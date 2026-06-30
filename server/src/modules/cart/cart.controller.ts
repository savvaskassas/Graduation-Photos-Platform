import { Response } from 'express';
import { AuthRequest } from '../../types';
import { cartService } from './cart.service';
import { addToCartSchema, removeItemSchema } from './cart.validation';

/**
 * Get customer's cart
 */
export const getCart = async (req: AuthRequest, res: Response) => {
  try {
    const customerId = req.user!.userId;

    const cart = await cartService.getCart(customerId);

    res.json({
      success: true,
      data: { cart },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to get cart',
    });
  }
};

/**
 * Add item to cart
 */
export const addItem = async (req: AuthRequest, res: Response) => {
  try {
    const customerId = req.user!.userId;

    // Validate input
    const validation = addToCartSchema.safeParse({ body: req.body });
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validation.error.errors,
      });
    }

    const result = await cartService.addItem(customerId, validation.data.body);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to add item to cart',
    });
  }
};

/**
 * Remove item from cart
 */
export const removeItem = async (req: AuthRequest, res: Response) => {
  try {
    const customerId = req.user!.userId;
    const { itemId } = req.params;

    const cart = await cartService.removeItem(customerId, itemId);

    res.json({
      success: true,
      data: { cart },
    });
  } catch (error: any) {
    res.status(404).json({
      success: false,
      message: error.message || 'Failed to remove item',
    });
  }
};

/**
 * Clear cart
 */
export const clearCart = async (req: AuthRequest, res: Response) => {
  try {
    const customerId = req.user!.userId;

    const result = await cartService.clearCart(customerId);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to clear cart',
    });
  }
};
