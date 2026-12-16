'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/Button';

export function PickButton({ label, variant = 'primary', className }: { label: string; variant?: 'primary' | 'outline'; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" variant={variant} disabled={pending} className={className}>
      <span aria-live="polite">{pending ? 'Picking a name…' : label}</span>
    </Button>
  );
}
