namespace portfolio.otc;
using { cuid, managed } from '@sap/cds/common';
entity Customers : cuid { name : String(100) not null; email : String(120); city : String(80); }
@assert.unique.sku: [sku]
entity Products : cuid { sku : String(30) not null; name : String(100) not null; priceCents : Integer not null; costCents : Integer not null; stock : Integer not null; reserved : Integer default 0; }
entity Orders : cuid, managed { customer : Association to Customers not null; status : String(20) default 'DRAFT'; currency : String(3) default 'EUR'; revenueCents : Integer default 0; costCents : Integer default 0; items : Composition of many OrderItems on items.order = $self; }
@assert.unique.line: [order, product]
entity OrderItems : cuid { order : Association to Orders not null; product : Association to Products not null; quantity : Integer not null; priceCents : Integer not null; costCents : Integer not null; }
@assert.unique.order: [order]
entity Invoices : cuid, managed { order : Association to Orders not null; amountCents : Integer not null; status : String(15) default 'OPEN'; paidAt : Timestamp; }
entity Events : cuid { order : Association to Orders not null; action : String(30) not null; occurredAt : Timestamp not null; detail : String(250); }
