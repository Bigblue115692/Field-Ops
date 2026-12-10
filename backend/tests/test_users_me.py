import pytest
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from conftest import PASSWORD

pytestmark = pytest.mark.django_db

ME_URL = "/api/v1/users/me/"
LOGIN_URL = "/api/v1/auth/login/"
NEW_PASSWORD = "An0ther-Str0ng-Pass!"


# GET /users/me/


def test_get_me_technician(tech_client, technician):
    response = tech_client.get(ME_URL)

    assert response.status_code == 200
    assert response.data == {
        "id": technician.id,
        "email": technician.email,
        "is_staff": False,
        "is_active": True,
    }


def test_get_me_admin(admin_client, admin_user):
    response = admin_client.get(ME_URL)

    assert response.status_code == 200
    assert response.data["id"] == admin_user.id
    assert response.data["is_staff"] is True


def test_get_me_never_exposes_credentials(tech_client):
    response = tech_client.get(ME_URL)

    for field in ("password", "token", "username", "first_name", "last_name"):
        assert field not in response.data


def test_get_me_requires_token(api_client, db):
    assert api_client.get(ME_URL).status_code == 401


def test_get_me_invalid_token(invalid_token_client, db):
    assert invalid_token_client.get(ME_URL).status_code == 401


def test_get_me_inactive_account_token_rejected(client_for, inactive_technician):
    assert client_for(inactive_technician).get(ME_URL).status_code == 401


# PATCH /users/me/ (password change only)


def test_change_password(tech_client, technician):
    old_token = Token.objects.get(user=technician).key

    response = tech_client.patch(
        ME_URL,
        {"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        format="json",
    )

    assert response.status_code == 200
    technician.refresh_from_db()
    assert technician.check_password(NEW_PASSWORD)
    assert not technician.check_password(PASSWORD)

    # Token is rotated: the old one is revoked, the new one works.
    new_token = response.data["token"]
    assert new_token != old_token
    assert not Token.objects.filter(key=old_token).exists()
    assert tech_client.get(ME_URL).status_code == 401

    fresh = APIClient()
    fresh.credentials(HTTP_AUTHORIZATION=f"Token {new_token}")
    assert fresh.get(ME_URL).status_code == 200


def test_change_password_then_login_with_new_password(tech_client, technician):
    tech_client.patch(
        ME_URL,
        {"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        format="json",
    )
    client = APIClient()

    old = client.post(
        LOGIN_URL, {"email": technician.email, "password": PASSWORD}, format="json"
    )
    new = client.post(
        LOGIN_URL, {"email": technician.email, "password": NEW_PASSWORD}, format="json"
    )

    assert old.status_code == 400
    assert new.status_code == 200


def test_change_password_wrong_current_password(tech_client, technician):
    response = tech_client.patch(
        ME_URL,
        {"current_password": "wrong", "new_password": NEW_PASSWORD},
        format="json",
    )

    assert response.status_code == 400
    assert "current_password" in response.data
    technician.refresh_from_db()
    assert technician.check_password(PASSWORD)


def test_change_password_weak_new_password(tech_client, technician):
    response = tech_client.patch(
        ME_URL, {"current_password": PASSWORD, "new_password": "123"}, format="json"
    )

    assert response.status_code == 400
    assert "new_password" in response.data
    technician.refresh_from_db()
    assert technician.check_password(PASSWORD)


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"current_password": PASSWORD},
        {"new_password": NEW_PASSWORD},
    ],
)
def test_change_password_missing_fields(tech_client, payload):
    assert tech_client.patch(ME_URL, payload, format="json").status_code == 400


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "new@example.com"},
        {"is_staff": True},
        {"is_superuser": True},
        {"is_active": False},
    ],
)
def test_cannot_update_email_or_role_without_password_fields(
    tech_client, technician, payload
):
    response = tech_client.patch(ME_URL, payload, format="json")

    assert response.status_code == 400
    technician.refresh_from_db()
    assert technician.email == "tech@example.com"
    assert technician.is_staff is False
    assert technician.is_superuser is False
    assert technician.is_active is True


def test_extra_role_and_email_fields_ignored_on_password_change(
    tech_client, technician
):
    response = tech_client.patch(
        ME_URL,
        {
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
            "email": "new@example.com",
            "is_staff": True,
            "is_superuser": True,
        },
        format="json",
    )

    assert response.status_code == 200
    technician.refresh_from_db()
    assert technician.email == "tech@example.com"
    assert technician.is_staff is False
    assert technician.is_superuser is False


def test_change_password_requires_token(api_client, db):
    response = api_client.patch(
        ME_URL,
        {"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        format="json",
    )

    assert response.status_code == 401


def test_change_password_invalid_token(invalid_token_client, db):
    response = invalid_token_client.patch(
        ME_URL,
        {"current_password": PASSWORD, "new_password": NEW_PASSWORD},
        format="json",
    )

    assert response.status_code == 401


@pytest.mark.parametrize("method", ["put", "delete", "post"])
def test_me_unsupported_methods(tech_client, method):
    assert getattr(tech_client, method)(ME_URL).status_code == 405
