/**
 * Photo access authorization result
 */
export interface PhotoAccessResult {
  hasAccess: boolean;
  reason?: 'no_purchase' | 'unpaid_order' | 'photo_not_in_event' | 'photo_not_purchased';
  orderId?: string;
  accessType?: 'individual_photo' | 'full_gallery';
}

/**
 * Order access details
 */
export interface OrderAccessDetails {
  orderId: string;
  eventId: string;
  status: string;
  hasFullGallery: boolean;
  purchasedPhotoIds: string[];
}
