import pytest
from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token

from conftest import PASSWORD

pytestmark = pytest.mark.django_db

User = get_user_model()

LOGIN_URL = "/api/v1/auth/login/"
LOGOUT_URL = "/api/v1/auth/logout/"
ME_URL = "/api/v1/users/me/"


# Login


def test_login_returns_token_and_user(api_client, technician):
    response = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200
    assert response.data["token"] == Token.objects.get(user=technician).key
    assert response.data["user"] == {
        "id": technician.id,
        "email": technician.email,
        "is_staff": False,
        "is_active": True,
    }
    assert "password" not in response.data["user"]


def test_login_email_is_case_insensitive(api_client, technician):
    response = api_client.post(
        LOGIN_URL, {"email": "TECH@Example.COM", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200


def test_login_reuses_existing_token(api_client, technician):
    first = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": PASSWORD}, format="json"
    )
    second = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": PASSWORD}, format="json"
    )

    assert first.data["token"] == second.data["token"]
    assert Token.objects.filter(user=technician).count() == 1


def test_admin_with_different_username_can_log_in_by_email(api_client):
    # e.g. an admin created with `createsuperuser`
    admin = User.objects.create_superuser(
        username="siteadmin", email="boss@example.com", password=PASSWORD
    )

    response = api_client.post(
        LOGIN_URL, {"email": "boss@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200
    assert response.data["user"]["id"] == admin.id
    assert response.data["user"]["is_staff"] is True


def test_login_wrong_password(api_client, technician):
    response = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": "wrong"}, format="json"
    )

    assert response.status_code == 400
    assert "token" not in response.data
    assert not Token.objects.filter(user=technician).exists()


def test_login_unknown_email(api_client, db):
    response = api_client.post(
        LOGIN_URL, {"email": "nobody@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 400
    assert "token" not in response.data


def test_login_unknown_email_and_wrong_password_share_error(api_client, technician):
    unknown = api_client.post(
        LOGIN_URL, {"email": "nobody@example.com", "password": PASSWORD}, format="json"
    )
    wrong = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": "wrong"}, format="json"
    )

    # Responses must not reveal which accounts exist.
    assert unknown.data == wrong.data


def test_login_inactive_account_rejected(api_client, inactive_technician):
    response = api_client.post(
        LOGIN_URL,
        {"email": inactive_technician.email, "password": PASSWORD},
        format="json",
    )

    assert response.status_code == 400
    assert not Token.objects.filter(user=inactive_technician).exists()


@pytest.mark.parametrize(
    "payload, missing",
    [
        ({}, {"email", "password"}),
        ({"email": "tech@example.com"}, {"password"}),
        ({"password": PASSWORD}, {"email"}),
    ],
)
def test_login_missing_fields(api_client, technician, payload, missing):
    response = api_client.post(LOGIN_URL, payload, format="json")

    assert response.status_code == 400
    assert missing <= set(response.data)


def test_login_invalid_email_format(api_client, db):
    response = api_client.post(
        LOGIN_URL, {"email": "not-an-email", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 400
    assert "email" in response.data


def test_login_ignores_stale_authorization_header(api_client, technician):
    api_client.credentials(HTTP_AUTHORIZATION="Token stale-or-invalid")

    response = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200


def test_login_is_rate_limited(api_client, technician):
    for _ in range(5):
        response = api_client.post(
            LOGIN_URL, {"email": technician.email, "password": "wrong"}, format="json"
        )
        assert response.status_code == 400

    response = api_client.post(
        LOGIN_URL, {"email": technician.email, "password": PASSWORD}, format="json"
    )

    assert response.status_code == 429


def test_login_get_not_allowed(api_client, db):
    assert api_client.get(LOGIN_URL).status_code == 405


# Logout


def test_logout_revokes_token(tech_client, technician):
    response = tech_client.post(LOGOUT_URL)

    assert response.status_code == 204
    assert not Token.objects.filter(user=technician).exists()
    assert tech_client.get(ME_URL).status_code == 401


def test_logout_requires_token(api_client, db):
    assert api_client.post(LOGOUT_URL).status_code == 401


def test_logout_invalid_token(invalid_token_client, db):
    assert invalid_token_client.post(LOGOUT_URL).status_code == 401
