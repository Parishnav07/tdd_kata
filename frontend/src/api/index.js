/** Typed-ish endpoints of the Event Ticket Booking API. */
import { apiRequest } from './client';

export const authApi = {
  register: (data) => apiRequest('/api/auth/register', { method: 'POST', body: data }),
  login: (data) => apiRequest('/api/auth/login', { method: 'POST', body: data }),
};

export const eventsApi = {
  listUpcoming: () => apiRequest('/api/events'),
  search: (filters) => apiRequest('/api/events/search', { query: filters }),
  create: (event) => apiRequest('/api/events', { method: 'POST', body: event }),
  update: (id, changes) => apiRequest(`/api/events/${id}`, { method: 'PUT', body: changes }),
  remove: (id) => apiRequest(`/api/events/${id}`, { method: 'DELETE' }),
  addSeats: (id, seats) => apiRequest(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } }),
  book: (id, tickets) => apiRequest(`/api/events/${id}/book`, { method: 'POST', body: { tickets } }),
};

export const bookingsApi = {
  mine: () => apiRequest('/api/bookings/me'),
  cancel: (id) => apiRequest(`/api/bookings/${id}/cancel`, { method: 'POST' }),
};
