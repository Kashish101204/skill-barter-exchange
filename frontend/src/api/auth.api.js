import axiosClient from './axiosClient';

/**
 * Thin wrappers around the auth endpoints. Components/context never
 * call axios directly - they call these functions, so the API surface
 * is documented in one place and easy to mock in tests.
 */
export const registerRequest = (payload) =>
  axiosClient.post('/auth/register', payload).then((res) => res.data);

export const loginRequest = (payload) =>
  axiosClient.post('/auth/login', payload).then((res) => res.data);

export const refreshRequest = () =>
  axiosClient.post('/auth/refresh').then((res) => res.data);

export const logoutRequest = () =>
  axiosClient.post('/auth/logout').then((res) => res.data);

export const getMeRequest = () =>
  axiosClient.get('/auth/me').then((res) => res.data);
