import pytest
from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from conftest import PASSWORD
from service_app.models import ServiceReport

pytestmark = pytest.mark.django_db

User = get_user_model()

USERS_URL = "/api/v1/users/"
LOGIN_URL = "/api/v1/auth/login/"
NEW_PASSWORD = "Fresh-Str0ng-Pass!"


def detail_url(user_id):
    return f"{USERS_URL}{user_id}/"


def login(email, password):
    return APIClient().post(
        LOGIN_URL, {"email": email, "password": password}, format="json"
    )


# POST /users/


def test_create_technician(admin_client):
    response = admin_client.post(
        USERS_URL, {"email": "new.tech@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 201
    user = User.objects.get(email="new.tech@example.com")
    assert response.data == {
        "id": user.id,
        "email": "new.tech@example.com",
        "is_staff": False,
        "is_active": True,
    }
    assert user.username == user.email
    assert user.check_password(PASSWORD)
    assert user.password != PASSWORD  # stored hashed
    assert "password" not in response.data


def test_created_technician_can_log_in(admin_client):
    admin_client.post(
        USERS_URL, {"email": "new.tech@example.com", "password": PASSWORD}, format="json"
    )

    assert login("new.tech@example.com", PASSWORD).status_code == 200


def test_create_technician_normalizes_email(admin_client):
    response = admin_client.post(
        USERS_URL, {"email": "  New.Tech@Example.COM ", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 201
    user = User.objects.get(pk=response.data["id"])
    assert user.email == "new.tech@example.com"
    assert user.username == "new.tech@example.com"


def test_create_technician_ignores_role_and_status_fields(admin_client):
    response = admin_client.post(
        USERS_URL,
        {
            "email": "sneaky@example.com",
            "password": PASSWORD,
            "is_staff": True,
            "is_superuser": True,
            "is_active": False,
        },
        format="json",
    )

    assert response.status_code == 201
    user = User.objects.get(email="sneaky@example.com")
    assert user.is_staff is False
    assert user.is_superuser is False
    assert user.is_active is True


def test_create_technician_duplicate_email(admin_client, technician):
    response = admin_client.post(
        USERS_URL, {"email": "TECH@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 400
    assert "email" in response.data
    assert User.objects.filter(email__iexact="tech@example.com").count() == 1


def test_create_technician_weak_password(admin_client):
    response = admin_client.post(
        USERS_URL, {"email": "new.tech@example.com", "password": "123"}, format="json"
    )

    assert response.status_code == 400
    assert "password" in response.data
    assert not User.objects.filter(email="new.tech@example.com").exists()


@pytest.mark.parametrize(
    "payload, field",
    [
        ({"password": PASSWORD}, "email"),
        ({"email": "new.tech@example.com"}, "password"),
        ({"email": "not-an-email", "password": PASSWORD}, "email"),
    ],
)
def test_create_technician_invalid_data(admin_client, payload, field):
    response = admin_client.post(USERS_URL, payload, format="json")

    assert response.status_code == 400
    assert field in response.data


# GET /users/


def test_list_returns_only_technicians(
    admin_client, admin_user, technician, other_technician, inactive_technician
):
    User.objects.create_superuser(
        username="root", email="root@example.com", password=PASSWORD
    )

    response = admin_client.get(USERS_URL)

    assert response.status_code == 200
    ids = {u["id"] for u in response.data}
    assert ids == {technician.id, other_technician.id, inactive_technician.id}
    for user in response.data:
        assert set(user) == {"id", "email", "is_staff", "is_active"}


# GET /users/{id}/


def test_retrieve_technician(admin_client, technician):
    response = admin_client.get(detail_url(technician.id))

    assert response.status_code == 200
    assert response.data["email"] == technician.email


def test_retrieve_admin_account_not_found(admin_client, admin_user):
    assert admin_client.get(detail_url(admin_user.id)).status_code == 404


def test_retrieve_nonexistent_user(admin_client):
    assert admin_client.get(detail_url(999999)).status_code == 404


# PATCH /users/{id}/


def test_update_technician_email_updates_username(admin_client, technician):
    response = admin_client.patch(
        detail_url(technician.id), {"email": "Renamed@Example.com"}, format="json"
    )

    assert response.status_code == 200
    technician.refresh_from_db()
    assert technician.email == "renamed@example.com"
    assert technician.username == "renamed@example.com"
    assert login("renamed@example.com", PASSWORD).status_code == 200


def test_update_technician_duplicate_email(admin_client, technician, other_technician):
    response = admin_client.patch(
        detail_url(technician.id), {"email": other_technician.email}, format="json"
    )

    assert response.status_code == 400
    technician.refresh_from_db()
    assert technician.email == "tech@example.com"


def test_update_technician_same_email_allowed(admin_client, technician):
    response = admin_client.patch(
        detail_url(technician.id), {"email": technician.email}, format="json"
    )

    assert response.status_code == 200


def test_deactivate_technician_revokes_token_and_blocks_login(
    admin_client, client_for, technician, report
):
    tech_client = client_for(technician)

    response = admin_client.patch(
        detail_url(technician.id), {"is_active": False}, format="json"
    )

    assert response.status_code == 200
    assert response.data["is_active"] is False
    assert not Token.objects.filter(user=technician).exists()
    assert tech_client.get("/api/v1/users/me/").status_code == 401
    assert login(technician.email, PASSWORD).status_code == 400

    # Historical reports are preserved.
    assert ServiceReport.objects.filter(pk=report.pk, technician=technician).exists()


def test_reactivate_technician(admin_client, inactive_technician):
    response = admin_client.patch(
        detail_url(inactive_technician.id), {"is_active": True}, format="json"
    )

    assert response.status_code == 200
    assert login(inactive_technician.email, PASSWORD).status_code == 200


def test_reset_technician_password(admin_client, client_for, technician):
    tech_client = client_for(technician)

    response = admin_client.patch(
        detail_url(technician.id), {"password": NEW_PASSWORD}, format="json"
    )

    assert response.status_code == 200
    assert "password" not in response.data
    technician.refresh_from_db()
    assert technician.check_password(NEW_PASSWORD)
    assert not Token.objects.filter(user=technician).exists()
    assert tech_client.get("/api/v1/users/me/").status_code == 401


def test_reset_technician_password_weak(admin_client, technician):
    response = admin_client.patch(
        detail_url(technician.id), {"password": "123"}, format="json"
    )

    assert response.status_code == 400
    technician.refresh_from_db()
    assert technician.check_password(PASSWORD)


def test_update_cannot_grant_admin_role(admin_client, technician):
    response = admin_client.patch(
        detail_url(technician.id),
        {"is_staff": True, "is_superuser": True},
        format="json",
    )

    assert response.status_code == 200
    technician.refresh_from_db()
    assert technician.is_staff is False
    assert technician.is_superuser is False


def test_update_admin_account_not_found(admin_client, admin_user):
    response = admin_client.patch(
        detail_url(admin_user.id), {"is_active": False}, format="json"
    )

    assert response.status_code == 404
    admin_user.refresh_from_db()
    assert admin_user.is_active is True


def test_update_nonexistent_user(admin_client):
    response = admin_client.patch(detail_url(999999), {"is_active": False}, format="json")

    assert response.status_code == 404


@pytest.mark.parametrize("method", ["put", "delete"])
def test_unsupported_methods(admin_client, technician, method):
    response = getattr(admin_client, method)(detail_url(technician.id))

    assert response.status_code == 405
    assert User.objects.filter(pk=technician.pk).exists()


# Authorization


def test_technician_cannot_list_users(tech_client):
    assert tech_client.get(USERS_URL).status_code == 403


def test_technician_cannot_create_users(tech_client):
    response = tech_client.post(
        USERS_URL, {"email": "x@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 403
    assert not User.objects.filter(email="x@example.com").exists()


def test_technician_cannot_retrieve_users(tech_client, technician, other_technician):
    assert tech_client.get(detail_url(other_technician.id)).status_code == 403
    assert tech_client.get(detail_url(technician.id)).status_code == 403


def test_technician_cannot_update_users(tech_client, technician, other_technician):
    other = tech_client.patch(
        detail_url(other_technician.id), {"is_active": False}, format="json"
    )
    own = tech_client.patch(detail_url(technician.id), {"is_staff": True}, format="json")

    assert other.status_code == 403
    assert own.status_code == 403
    other_technician.refresh_from_db()
    technician.refresh_from_db()
    assert other_technician.is_active is True
    assert technician.is_staff is False


@pytest.mark.parametrize(
    "method, url_kind",
    [("get", "list"), ("post", "list"), ("get", "detail"), ("patch", "detail")],
)
def test_user_management_requires_token(api_client, technician, method, url_kind):
    url = USERS_URL if url_kind == "list" else detail_url(technician.id)

    assert getattr(api_client, method)(url).status_code == 401


def test_user_management_invalid_token(invalid_token_client, db):
    assert invalid_token_client.get(USERS_URL).status_code == 401
