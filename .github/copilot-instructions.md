I want to create a CRUD page from this database:

## Database

```
model Customers {
  id             String           @id @default(cuid())
  name           String
  email          String?
  phone          String?
  address        String
  city           String
  latitude       Float?
  longitude      Float?
  creditLimit    Float            @default(0)
  isActive       Boolean          @default(true)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
  code           String           @unique
  credit_notes   credit_notes[]
  customerVisits CustomerVisits[]
  deliveryNotes  DeliveryNotes[]
  invoices       Invoices[]
  orders         Orders[]

  @@map("customers")
}
```

## Reference

Consistance layout and style will reference the folder page "/inventori/produksi"
Use custom UI from Components/UI

## I want to make modul customer

In the Sidebar Page, it will be named the "Kustomer" module. The page created will be placed at the path "management/kustomer" and read on layout.tsx will contain this data:
const myStaticData = {
module: "management",
subModule: "kustomer",
allowedRole: ["OWNER", "ADMIN"],
data: await getCategories(), // adjust according to the data retrieval
};

### Main Features:

make CRUD customer.

### Data Storage:

Save to Payments and update customer tale

### Example Scenarios:

User can add new customer, can edit, and delete

Make everything complete so that it can CRUD the data.