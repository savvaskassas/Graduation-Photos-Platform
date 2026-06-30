# Photo Download Authorization - Implementation Summary

## Overview
Strict authorization logic for secure original photo downloads with reusable service layer and detailed error messages.

---

## A. Files Created

### 1. `src/types/authorization.types.ts`
**Purpose**: TypeScript types for authorization operations

**Exports**:
```typescript
interface PhotoAccessResult {
  hasAccess: boolean;
  reason?: 'no_purchase' | 'unpaid_order' | 'photo_not_in_event' | 'photo_not_purchased';
  orderId?: string;
  accessType?: 'individual_photo' | 'full_gallery';
}

interface OrderAccessDetails {
  orderId: string;
  eventId: string;
  status: string;
  hasFullGallery: boolean;
  purchasedPhotoIds: string[];
}
```

---

### 2. `src/services/authorization/photo-download-authorization.service.ts`
**Purpose**: Dedicated authorization service for photo download access control

**Business Rules Enforced**:
1. ✅ Photo must belong to an event
2. ✅ Customer must have a PAID order
3. ✅ Order must include the photo (individual purchase) OR full gallery for that event
4. ✅ Unauthorized users rejected
5. ✅ Photographers should not use this customer download flow

**Key Methods**:

```typescript
// Simple boolean check
canAccessPhoto(customerId: string, photoId: string): Promise<boolean>

// Detailed access information with reason
getPhotoAccessDetails(customerId: string, photoId: string): Promise<PhotoAccessResult>

// Get all orders granting access to a photo
getOrdersGrantingAccess(customerId: string, photoId: string): Promise<string[]>

// Get order details
getOrderAccessDetails(customerId: string, orderId: string): Promise<OrderAccessDetails | null>

// Check if customer has any paid orders
hasPaidOrders(customerId: string): Promise<boolean>

// Get all downloadable photos for an event
getDownloadablePhotosForEvent(customerId: string, eventId: string): Promise<string[]>
```

---

## B. Files Updated

### 1. `src/modules/downloads/downloads.service.ts`
**Changes**:
- ✅ Imported `photoDownloadAuthorizationService`
- ✅ Replaced `canAccessPhoto` implementation to delegate to authorization service
- ✅ Kept existing methods unchanged (backward compatible)

**Before**:
```typescript
async canAccessPhoto(customerId: string, photoId: string): Promise<boolean> {
  // 50+ lines of authorization logic inline
}
```

**After**:
```typescript
async canAccessPhoto(customerId: string, photoId: string): Promise<boolean> {
  return photoDownloadAuthorizationService.canAccessPhoto(customerId, photoId);
}
```

---

### 2. `src/modules/downloads/downloads.controller.ts`
**Changes**:
- ✅ Imported `photoDownloadAuthorizationService`
- ✅ Enhanced `generateSignedDownloadUrl` with detailed error messages
- ✅ Uses `getPhotoAccessDetails` for specific error reasons

**Error Messages**:
- `no_purchase`: "You have not purchased this photo. Please complete your purchase first."
- `unpaid_order`: "Your order is not yet paid. Please complete payment to download."
- `photo_not_in_event`: "This photo does not belong to the event you purchased."
- `photo_not_purchased`: "This specific photo was not included in your purchase."

---

## C. Example Controller/Service Usage

### 1. Basic Authorization Check

```typescript
import { photoDownloadAuthorizationService } from './services/authorization/photo-download-authorization.service';

// Simple boolean check
const hasAccess = await photoDownloadAuthorizationService.canAccessPhoto(customerId, photoId);

if (!hasAccess) {
  return res.status(403).json({ error: 'Access denied' });
}
```

### 2. Detailed Authorization with Error Messages

```typescript
import { photoDownloadAuthorizationService } from './services/authorization/photo-download-authorization.service';

// Get detailed access information
const accessDetails = await photoDownloadAuthorizationService.getPhotoAccessDetails(customerId, photoId);

if (!accessDetails.hasAccess) {
  const errorMessages = {
    no_purchase: 'You have not purchased this photo.',
    unpaid_order: 'Your order is not yet paid.',
    photo_not_in_event: 'This photo does not belong to the event you purchased.',
    photo_not_purchased: 'This specific photo was not included in your purchase.',
  };

  return res.status(403).json({
    error: errorMessages[accessDetails.reason!],
    reason: accessDetails.reason,
  });
}

// Access granted
console.log(`Access granted via ${accessDetails.accessType}`); // 'individual_photo' or 'full_gallery'
```

### 3. Get All Downloadable Photos for Event

```typescript
import { photoDownloadAuthorizationService } from './services/authorization/photo-download-authorization.service';

// Get all photos customer can download from an event
const photoIds = await photoDownloadAuthorizationService.getDownloadablePhotosForEvent(customerId, eventId);

console.log(`Customer can download ${photoIds.length} photos from this event`);
```

### 4. Check Order Access Details

```typescript
import { photoDownloadAuthorizationService } from './services/authorization/photo-download-authorization.service';

// Get order details
const orderDetails = await photoDownloadAuthorizationService.getOrderAccessDetails(customerId, orderId);

if (!orderDetails) {
  return res.status(404).json({ error: 'Order not found or not paid' });
}

if (orderDetails.hasFullGallery) {
  console.log('Customer purchased full gallery');
} else {
  console.log(`Customer purchased ${orderDetails.purchasedPhotoIds.length} individual photos`);
}
```

### 5. In Download Controller

```typescript
import { photoDownloadAuthorizationService } from './services/authorization/photo-download-authorization.service';
import { downloadsService } from './downloads.service';

export const downloadPhoto = async (req: AuthRequest, res: Response) => {
  const customerId = req.user!.userId;
  const { photoId } = req.params;

  // Check authorization
  const accessDetails = await photoDownloadAuthorizationService.getPhotoAccessDetails(customerId, photoId);

  if (!accessDetails.hasAccess) {
    return res.status(403).json({
      error: 'Access denied',
      reason: accessDetails.reason,
    });
  }

  // Generate signed URL
  const result = await downloadsService.generateSignedDownloadUrl(customerId, photoId);

  res.json({
    success: true,
    data: result,
  });
};
```

### 6. In Order Completion Handler

```typescript
import { photoDownloadAuthorizationService } from './services/authorization/photo-download-authorization.service';

async function handleOrderPaid(orderId: string, customerId: string) {
  // Get order details
  const orderDetails = await photoDownloadAuthorizationService.getOrderAccessDetails(customerId, orderId);

  if (!orderDetails) {
    throw new Error('Order not found');
  }

  // Get all downloadable photos
  const photoIds = await photoDownloadAuthorizationService.getDownloadablePhotosForEvent(
    customerId,
    orderDetails.eventId
  );

  // Send email with download links
  await sendDownloadEmail(customerId, photoIds);
}
```

---

## D. Assumptions About Existing Order Models

### Verified Schema Assumptions:

✅ **Order Model** (`model Order`):
- `id` - Order ID (CUID)
- `customerId` - Customer user ID
- `eventId` - Event ID
- `status` - OrderStatus enum (PENDING, CHECKOUT_CREATED, PAID, FAILED, CANCELLED, REFUNDED)
- `items` - Relation to OrderItem[]

✅ **OrderItem Model** (`model OrderItem`):
- `id` - Order item ID (CUID)
- `orderId` - Order ID
- `photoId` - Photo ID (nullable for full gallery)
- `itemType` - CartItemType enum (PHOTO, FULL_GALLERY)
- `photo` - Relation to Photo (nullable)

✅ **OrderStatus Enum**:
```prisma
enum OrderStatus {
  PENDING
  CHECKOUT_CREATED
  PAID          // ← Only PAID orders grant download access
  FAILED
  CANCELLED
  REFUNDED
}
```

✅ **CartItemType Enum**:
```prisma
enum CartItemType {
  PHOTO          // Individual photo purchase
  FULL_GALLERY   // Full event gallery purchase
}
```

### Authorization Logic Flow:

1. **Find PAID Order**:
   ```sql
   WHERE customerId = ? AND status = 'PAID'
   ```

2. **Check Order Items**:
   - If `itemType = FULL_GALLERY` AND `photo = null`:
     → Customer purchased full gallery
     → Check if photo belongs to order's event
   
   - If `photoId = ?`:
     → Customer purchased specific photo
     → Grant access

3. **Reject if**:
   - No PAID order found
   - Order doesn't include the photo
   - Photo not in the event (for full gallery purchases)

---

## E. Authorization Test Cases

### Test Case 1: Individual Photo Purchase
```typescript
// Setup
const order = await prisma.order.create({
  data: {
    customerId: 'customer_123',
    eventId: 'event_456',
    status: 'PAID',
    items: {
      create: {
        photoId: 'photo_789',
        itemType: 'PHOTO',
        title: 'Graduation Photo',
        price: 5.00,
      },
    },
  },
});

// Test
const hasAccess = await photoDownloadAuthorizationService.canAccessPhoto('customer_123', 'photo_789');
expect(hasAccess).toBe(true);

const noAccess = await photoDownloadAuthorizationService.canAccessPhoto('customer_123', 'photo_999');
expect(noAccess).toBe(false);
```

### Test Case 2: Full Gallery Purchase
```typescript
// Setup
const order = await prisma.order.create({
  data: {
    customerId: 'customer_123',
    eventId: 'event_456',
    status: 'PAID',
    items: {
      create: {
        photoId: null,
        itemType: 'FULL_GALLERY',
        title: 'Full Gallery',
        price: 50.00,
      },
    },
  },
});

// Test - should have access to all photos in event
const photo1 = await prisma.photo.create({ data: { eventId: 'event_456', ... } });
const photo2 = await prisma.photo.create({ data: { eventId: 'event_456', ... } });

const hasAccess1 = await photoDownloadAuthorizationService.canAccessPhoto('customer_123', photo1.id);
const hasAccess2 = await photoDownloadAuthorizationService.canAccessPhoto('customer_123', photo2.id);

expect(hasAccess1).toBe(true);
expect(hasAccess2).toBe(true);

// Photo from different event - should not have access
const photo3 = await prisma.photo.create({ data: { eventId: 'event_999', ... } });
const noAccess = await photoDownloadAuthorizationService.canAccessPhoto('customer_123', photo3.id);
expect(noAccess).toBe(false);
```

### Test Case 3: Unpaid Order
```typescript
// Setup
const order = await prisma.order.create({
  data: {
    customerId: 'customer_123',
    eventId: 'event_456',
    status: 'PENDING', // Not PAID
    items: {
      create: {
        photoId: 'photo_789',
        itemType: 'PHOTO',
        title: 'Graduation Photo',
        price: 5.00,
      },
    },
  },
});

// Test - should not have access
const hasAccess = await photoDownloadAuthorizationService.canAccessPhoto('customer_123', 'photo_789');
expect(hasAccess).toBe(false);
```

### Test Case 4: Different Customer
```typescript
// Setup
const order = await prisma.order.create({
  data: {
    customerId: 'customer_123',
    eventId: 'event_456',
    status: 'PAID',
    items: {
      create: {
        photoId: 'photo_789',
        itemType: 'PHOTO',
        title: 'Graduation Photo',
        price: 5.00,
      },
    },
  },
});

// Test - different customer should not have access
const hasAccess = await photoDownloadAuthorizationService.canAccessPhoto('customer_999', 'photo_789');
expect(hasAccess).toBe(false);
```

---

## F. Security Features

✅ **Strict Authorization**: Only PAID orders grant access

✅ **Customer Isolation**: Customers can only access their own purchases

✅ **Event Boundary**: Full gallery purchases limited to event photos

✅ **No Photographer Access**: This flow is customer-only (photographers use different endpoints)

✅ **Reusable Logic**: Authorization separated from download logic

✅ **Detailed Errors**: Specific error messages for debugging

✅ **Type-Safe**: Full TypeScript support

✅ **Database-Driven**: All checks via Prisma queries

---

## G. Performance Considerations

✅ **Single Query**: `canAccessPhoto` uses one Prisma query with includes

✅ **Indexed Fields**: Order queries use indexed fields (customerId, status, eventId)

✅ **Efficient Checks**: Boolean checks short-circuit on first match

✅ **No N+1 Queries**: Uses Prisma includes instead of separate queries

---

## H. API Error Responses

### No Purchase:
```json
{
  "success": false,
  "message": "You have not purchased this photo. Please complete your purchase first.",
  "reason": "no_purchase"
}
```

### Photo Not in Event:
```json
{
  "success": false,
  "message": "This photo does not belong to the event you purchased.",
  "reason": "photo_not_in_event",
  "orderId": "clx123abc"
}
```

### Photo Not Purchased:
```json
{
  "success": false,
  "message": "This specific photo was not included in your purchase.",
  "reason": "photo_not_purchased",
  "orderId": "clx123abc"
}
```

---

## I. Key Benefits

✅ **Reusable**: Authorization logic in dedicated service

✅ **Maintainable**: Single source of truth for access rules

✅ **Testable**: Easy to unit test authorization logic

✅ **Flexible**: Multiple methods for different use cases

✅ **Detailed**: Provides reasons for access denial

✅ **Type-Safe**: Full TypeScript support

✅ **Production-Ready**: Strict security, proper error handling

---

**Status**: ✅ Photo Download Authorization Complete

**Ready for**: Production use with strict access control
