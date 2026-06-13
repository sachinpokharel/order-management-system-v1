declare module '#auth-utils' {
  interface User {
    id: string;
    email: string;
    name: string;
    role:
      | 'admin'
      | 'order_manager'
      | 'support_staff'
      | 'accountant'
      | 'delivery_coordinator'
      | 'member'
      | 'viewer';
  }
}

export {};
