export enum CartItemType {
  PHOTO = 'PHOTO',
  FULL_GALLERY = 'FULL_GALLERY'
}

export interface CartItem {
  id: string;
  cartId: string;
  photoId?: string;
  photo?: {
    id: string;
    fileName: string;
    urlPreview: string;
    urlWatermark: string;
    width: number;
    height: number;
  };
  itemType: CartItemType;
  quantity: number;
  unitPrice: number;
  createdAt: string;
}

export interface Cart {
  id: string;
  customerId: string;
  eventId: string;
  event: {
    id: string;
    title: string;
    date: string;
  };
  items: CartItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AddToCartPayload {
  photoId?: string;
  itemType: CartItemType;
  eventId: string;
}
