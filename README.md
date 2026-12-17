# SAP Order-to-Cash Management

A small SAP CAP application for managing sales orders from creation to payment. The idea is to connect the warehouse side of an order with the sales and accounting side, rather than treating inventory and invoicing as separate applications.

The project runs locally with SQLite and uses SAPUI5 for the interface. All customers and products in the sample database are fictional.

## Business process

```mermaid
flowchart LR
    A[Draft order] --> B[Submit for approval]
    B --> C[Approve and reserve stock]
    C --> D[Ship and issue goods]
    D --> E[Create invoice]
    E --> F[Record payment]
    B -->|Reject| A
    C -->|Cancel| G[Release stock]
```

An order can only be edited while it is a draft. Approval reserves inventory, so two orders cannot use the same available stock. Shipping reduces both physical and reserved stock. An invoice is created after shipping and payment closes the order.

The overview shows order counts, open invoices, net sales, recorded payments and gross profit. Gross profit is calculated from the sales value minus the stored product cost; it is not an accounting profit-and-loss statement.

## Stack

- SAP Cloud Application Programming Model (CAP), Node.js
- CDS for the domain model and service definitions
- OData V4
- SAPUI5 with the Horizon theme
- SQLite for local persistence
- Node.js test runner

## Running locally

Requirements: Node.js 22 or later, npm and an internet connection to install dependencies and load SAPUI5 in the browser.

```bash
npm install
npm run deploy:local
npm run dev
```

Open <http://localhost:4004/orders/index.html> for the application. The OData service is at <http://localhost:4004/odata/v4/otc/> and its metadata is at `/odata/v4/otc/$metadata`.

The deployment loads sample customer and product records. Orders and invoices are created through the application. The local database is excluded from Git.

## Example workflow

1. Open **Sales orders**, select Alpine Workshop GmbH and create an order.
2. Add three units of FIX-100 (Industrial fastener set).
3. Submit the order and approve it. In Inventory, three units should now be reserved.
4. Ship the order. Physical stock should decrease from 120 to 117, and reserved stock should return to zero (assuming a fresh database).
5. Create the invoice and record payment.
6. Check the Overview and Invoices tabs. This order has a net sales value of EUR 74.70, a cost of EUR 40.50 and a gross profit of EUR 34.20.

Try approving an order that exceeds available stock, or cancelling an approved order to see how reservations are handled.

## Project structure

```text
app/orders/       SAPUI5 application
db/schema.cds    Customers, products, orders, items, invoices and events
db/data/         Sample records
srv/otc.cds      OData service and actions
srv/otc.js       Transactional service handlers
srv/domain.js    Order transitions, inventory rules and calculations
test/            Unit tests and HTTP integration test
```

The interface sends business actions to the CAP service instead of modifying order statuses directly. Read-only projections expose the current data. The service validates transitions and updates inventory and order records within the request transaction. Prices and costs are stored in integer cents to avoid floating-point rounding in order totals.

## Testing

```bash
npm test
npm run build
```

With the local server running and a separate, freshly seeded database, run:

```bash
npm run test:integration
```

The integration test creates an order, checks an invalid transition, completes the sales cycle and checks the resulting inventory and invoice. It writes data to the database; do not run it against a database containing records you want to preserve. Set `OTC_URL` if the server is running at another address.

## Relationship to SAP business modules

| Area | Process represented |
| --- | --- |
| SD | Sales order, delivery and billing |
| MM / inventory | Availability, reservation and goods issue |
| FI | Invoice and payment status |
| CO | Product cost and gross margin reporting |

This is a standalone CAP portfolio project, not an S/4HANA installation or a configuration of the actual SAP modules. There is no connection to a company SAP system. VAT, accounting journal entries, returns, partial deliveries, credit checks and role-based approvals are outside the current scope. Authentication is intentionally local/demo only. Before a production deployment, proper authentication, authorization, database configuration and further integration testing would be needed.

## Verification

The standalone business-rule tests pass. JavaScript syntax has been checked. The CAP build, HTTP integration test and browser interface still need to be verified after installing the dependencies; registry access was unavailable in the build environment.
