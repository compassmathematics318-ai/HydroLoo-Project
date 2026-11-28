import { DataProvider } from '../lib/store';
import AppLayout from './AppLayout';
export default function Application() {
  return (
    <DataProvider>
      <AppLayout />
    </DataProvider>
  );
}
