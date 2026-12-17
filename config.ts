export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const getAuthHeaders = (): Record<string, string> => ({
  Authorization: `Bearer ${localStorage.getItem('jwt_token') || ''}`,
  'Content-Type': 'application/json',
});

export const fCurrency = (num: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);

export const fNumber = (num: number, maximumFractionDigits = 0) =>
  new Intl.NumberFormat('id-ID', {
    maximumFractionDigits,
  }).format(num);

export type UserRole = 'admin' | 'manager' | 'operator' | 'kasir';

export const COA = [
  { code: '11001', name: 'Kas & Bank', type: 'ASSET' },
  { code: '12001', name: 'Persediaan Gabah', type: 'ASSET' },
  { code: '12002', name: 'Persediaan Beras Jadi', type: 'ASSET' },
  { code: '13001', name: 'Piutang Dagang', type: 'ASSET' },
  { code: '21001', name: 'Utang Dagang (Petani)', type: 'LIABILITY' },
  { code: '31001', name: 'Modal Pemilik', type: 'EQUITY' },
  { code: '41001', name: 'Pendapatan Penjualan', type: 'REVENUE' },
  { code: '51001', name: 'HPP (Harga Pokok Penjualan)', type: 'EXPENSE' },
  { code: '61001', name: 'Biaya Listrik & Solar', type: 'EXPENSE' },
  { code: '61002', name: 'Biaya Gaji Borongan', type: 'EXPENSE' },
  { code: '61003', name: 'Biaya Perawatan Mesin', type: 'EXPENSE' },
];

export const INITIAL_STATE = {
  piles: [
    { id: 'A', currentWeight: 10000, type: 'GKG' },
    { id: 'B', currentWeight: 15000, type: 'GKG' },
    { id: 'C', currentWeight: 8000, type: 'GKP' },
    { id: 'D', currentWeight: 5000, type: 'GKG' },
    { id: 'E', currentWeight: 12000, type: 'GKG' },
  ],
  inventory: [
    { id: 'p1', name: 'Beras Premium (Kepala)', quantity: 0, unit: 'kg' },
    { id: 'p2', name: 'Beras Medium', quantity: 0, unit: 'kg' },
    { id: 'p3', name: 'Broken (Patah)', quantity: 0, unit: 'kg' },
    { id: 'p4', name: 'Menir', quantity: 0, unit: 'kg' },
    { id: 'p5', name: 'Katul / Dedak', quantity: 0, unit: 'kg' },
  ],
  masterSuppliers: [],
  masterCustomers: [],
  purchaseBook: [],
  productionBook: [],
  salesBook: [],
  expenseBook: [],
  journal: [],
  accounts: COA,
};
