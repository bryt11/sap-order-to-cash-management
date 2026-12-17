using { portfolio.otc as db } from '../db/schema';
@path: 'otc'
service OTCService {
  @readonly entity Customers as projection on db.Customers;
  @readonly entity Products as projection on db.Products;
  @readonly entity Orders as projection on db.Orders;
  @readonly entity OrderItems as projection on db.OrderItems;
  @readonly entity Invoices as projection on db.Invoices;
  @readonly entity Events as projection on db.Events;
  action createOrder(customer: UUID) returns Orders;
  action addItem(orderID: UUID, product: UUID, quantity: Integer) returns Orders;
  action removeItem(orderID: UUID, itemID: UUID) returns Orders;
  action transition(orderID: UUID, step: String) returns Orders;
  action createCustomer(name: String, email: String, city: String) returns Customers;
  action createProduct(sku: String, name: String, priceCents: Integer, costCents: Integer, stock: Integer) returns Products;
  action restock(product: UUID, quantity: Integer) returns Products;
  type Summary { orders: Integer; pendingApproval: Integer; invoicedCents: Integer; paidCents: Integer; profitCents: Integer; openInvoices: Integer; }
  function summary() returns Summary;
}
