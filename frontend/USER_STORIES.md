# Field Ops — Frontend User Stories

## 1. Login Page

- As a user, I want to enter my registered email address
  and password to securely authenticate.

- As a user, I want to toggle the visibility of my password.

- As a user, I want to receive an error message when my
  login credentials are invalid.

- As a user, I want to see a loading indicator while my
  credentials are being authenticated.

- As an office admin, I want to be automatically redirected
  to the admin dashboard upon successful authentication.

- As an electrician, I want to be automatically redirected
  to the service history page associated with my authorized
  job assignment upon successful authentication.

- As a user, I want to remain authenticated while navigating
  within the application.

- As a user, I want the login page to be responsive and
  accessible on both desktop and mobile devices.

- As an unauthorized user, I should not be able to access
  protected pages without successfully authenticating.

## 2. Admin Dashboard Page

- As an office admin, I want to view the total number of
  service reports, locations, and registered electricians.

- As an office admin, I want to view recently received
  service reports.

- As an office admin, I want to view a chart displaying
  the number of service reports received over time.

- As an office admin, I want to navigate between management
  sections using a persistent sidebar.

- As an office admin, I want to view all service reports.

- As an office admin, I want to search, filter, and sort
  service reports by address, electrician, and received date.

- As an office admin, I want to select a service report
  and view its complete contents and associated attachments.

- As an office admin, I want to manually create a service
  report and upload PDF attachments.

- As an office admin, I want to update existing service reports.

- As an office admin, I want to delete existing service reports.

- As an office admin, I want to view all registered
  service locations.

- As an office admin, I want to search for service locations
  by address.

- As an office admin, I want to select a location and view
  its complete service history.

- As an office admin, I want to create new service locations.

- As an office admin, I want to update existing service locations.

- As an office admin, I want to delete service locations
  that have no associated service reports.

- As an office admin, I want to view all registered electricians.

- As an office admin, I want to register new electricians
  using their email address and an initial password.

- As an office admin, I want to update an electrician's
  registered email address.

- As an office admin, I want to reset an electrician's password.

- As an office admin, I want to activate and deactivate
  electrician accounts.

- As an office admin, I want to distinguish between active
  and inactive electrician accounts.

- As an office admin, I want to view my account information
  and change my password.

- As an office admin, I want to receive confirmation prompts
  before performing destructive operations.

- As an office admin, I want to receive success and error
  messages when performing operations.

- As an office admin, I want to see loading indicators
  while data is being retrieved or modified.

- As an office admin, I want the dashboard to be responsive
  across different screen sizes.

- As an office admin, I want to securely log out.

- As an office admin, I want the dashboard to be accessible
  exclusively to authenticated office administrators.

## 3. Electrician Service History Page

- As an electrician, I want to view the complete address
  of my assigned service location.

- As an electrician, I want to view all historical service
  reports associated with my assigned service location.

- As an electrician, I want service reports to be displayed
  in chronological order, with the most recent reports first.

- As an electrician, I want to search and filter historical
  service reports by date and report content.

- As an electrician, I want to select an individual service
  report and view its complete contents.

- As an electrician, I want to view the original sender's
  email address and the received date and time of each report.

- As an electrician, I want to view all PDF attachments
  associated with an individual service report.

- As an electrician, I want to securely open and read
  authorized PDF attachments.

- As an electrician, I want to receive a message when no
  historical service reports exist for my assigned location.

- As an electrician, I want to see a loading indicator
  while service history is being retrieved.

- As an electrician, I want the service history page to
  be responsive and accessible from my mobile device.

- As an electrician, I want to view my account information
  and change my password.

- As an electrician, I want to securely log out.

- As an electrician, I should only have read-only access
  to service reports and their associated attachments.

- As an electrician, I should not be able to access
  service history belonging to unauthorized locations.

- As an electrician, I should not be able to access
  the admin dashboard or administrative functionality.