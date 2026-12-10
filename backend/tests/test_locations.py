import pytest

from service_app.models import Location

pytestmark = pytest.mark.django_db

LOCATIONS_URL = "/api/v1/locations/"

VALID_LOCATION = {
    "street_address": "300 Pine Rd",
    "city": "Capital City",
    "state": "IL",
    "zip_code": "62702",
}


def detail_url(location_id):
    return f"{LOCATIONS_URL}{location_id}/"


# Admin access


def test_list_locations(admin_client, location, other_location):
    response = admin_client.get(LOCATIONS_URL)

    assert response.status_code == 200
    assert [loc["id"] for loc in response.data] == [location.id, other_location.id]
    assert set(response.data[0]) == {"id", "street_address", "city", "state", "zip_code"}


def test_retrieve_location(admin_client, location):
    response = admin_client.get(detail_url(location.id))

    assert response.status_code == 200
    assert response.data["street_address"] == location.street_address


def test_create_location(admin_client):
    response = admin_client.post(LOCATIONS_URL, VALID_LOCATION, format="json")

    assert response.status_code == 201
    created = Location.objects.get(pk=response.data["id"])
    assert created.street_address == VALID_LOCATION["street_address"]
    assert created.zip_code == VALID_LOCATION["zip_code"]


@pytest.mark.parametrize("missing", ["street_address", "city", "state", "zip_code"])
def test_create_location_missing_field(admin_client, missing):
    payload = {k: v for k, v in VALID_LOCATION.items() if k != missing}

    response = admin_client.post(LOCATIONS_URL, payload, format="json")

    assert response.status_code == 400
    assert missing in response.data
    assert not Location.objects.exists()


def test_create_location_field_too_long(admin_client):
    payload = {**VALID_LOCATION, "zip_code": "1" * 11}

    response = admin_client.post(LOCATIONS_URL, payload, format="json")

    assert response.status_code == 400
    assert "zip_code" in response.data


def test_update_location(admin_client, location):
    response = admin_client.patch(
        detail_url(location.id), {"city": "New Springfield"}, format="json"
    )

    assert response.status_code == 200
    location.refresh_from_db()
    assert location.city == "New Springfield"
    assert location.street_address == "100 Main St"


def test_update_location_invalid_data(admin_client, location):
    response = admin_client.patch(detail_url(location.id), {"city": ""}, format="json")

    assert response.status_code == 400
    location.refresh_from_db()
    assert location.city == "Springfield"


def test_delete_location(admin_client, location):
    response = admin_client.delete(detail_url(location.id))

    assert response.status_code == 204
    assert not Location.objects.filter(pk=location.pk).exists()


def test_delete_location_with_reports_conflict(admin_client, location, report):
    response = admin_client.delete(detail_url(location.id))

    assert response.status_code == 409
    assert Location.objects.filter(pk=location.pk).exists()


@pytest.mark.parametrize("method", ["get", "patch", "delete"])
def test_nonexistent_location(admin_client, method):
    assert getattr(admin_client, method)(detail_url(999999)).status_code == 404


def test_put_not_allowed(admin_client, location):
    response = admin_client.put(detail_url(location.id), VALID_LOCATION, format="json")

    assert response.status_code == 405


# Technicians are restricted until assignment-based authorization exists.


def test_technician_cannot_list_locations(tech_client, location):
    assert tech_client.get(LOCATIONS_URL).status_code == 403


def test_technician_cannot_retrieve_location(tech_client, location, report):
    # Even a location where the technician has a report.
    assert tech_client.get(detail_url(location.id)).status_code == 403


def test_technician_cannot_create_location(tech_client):
    response = tech_client.post(LOCATIONS_URL, VALID_LOCATION, format="json")

    assert response.status_code == 403
    assert not Location.objects.exists()


def test_technician_cannot_update_location(tech_client, location):
    response = tech_client.patch(detail_url(location.id), {"city": "X"}, format="json")

    assert response.status_code == 403
    location.refresh_from_db()
    assert location.city == "Springfield"


def test_technician_cannot_delete_location(tech_client, location):
    assert tech_client.delete(detail_url(location.id)).status_code == 403
    assert Location.objects.filter(pk=location.pk).exists()


# Authentication


@pytest.mark.parametrize(
    "method, url_kind",
    [
        ("get", "list"),
        ("post", "list"),
        ("get", "detail"),
        ("patch", "detail"),
        ("delete", "detail"),
    ],
)
def test_locations_require_token(api_client, location, method, url_kind):
    url = LOCATIONS_URL if url_kind == "list" else detail_url(location.id)

    assert getattr(api_client, method)(url).status_code == 401


def test_locations_invalid_token(invalid_token_client, db):
    assert invalid_token_client.get(LOCATIONS_URL).status_code == 401


def test_locations_inactive_account_token(client_for, inactive_technician):
    assert client_for(inactive_technician).get(LOCATIONS_URL).status_code == 401
