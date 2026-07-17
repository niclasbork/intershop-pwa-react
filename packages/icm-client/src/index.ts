export { createIcmClient, IcmError } from './client';
export type { IcmClient, IcmClientConfig, IcmRequestOptions, IcmResponse } from './client';
export * from './types';
export { getCategory, getCategoryTree } from './services/categories';
export { getCategoryProducts, getProduct, searchProducts } from './services/products';
export {
  addItemsToBasket,
  createBasket,
  getCurrentBasket,
  removeBasketItem,
  updateBasketItem,
} from './services/basket';
export type { Basket, BasketLineItem } from './services/basket';
export { fetchAnonymousTokens, loginWithPassword, refreshTokens } from './services/token';
export type { IcmTokens } from './services/token';
export { getCurrentCustomer, logoutUser, registerPrivateCustomer } from './services/auth';
export type { Customer, PrivateCustomerRegistration, RegistrationAddress } from './services/auth';
export {
  createBasketAddress,
  getEligiblePaymentMethods,
  getEligibleShippingMethods,
  mergeBaskets,
  setBasketPayment,
  updateCurrentBasket,
} from './services/basket';
export type { BasketAddress, PaymentMethod, ShippingMethod } from './services/basket';
export { createOrder, getOrders } from './services/orders';
export type { Order } from './services/orders';
