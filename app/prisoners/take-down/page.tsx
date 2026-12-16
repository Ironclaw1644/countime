import { Container } from '@/components/ui/Container';
import { RemoveForm } from '@/components/prisoners/RemoveForm';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Take a name down',
  description: 'Ask Countime to take you or someone in your family off the list.',
  path: '/prisoners/take-down',
  noindex: true,
});

export default function TakeDownPage() {
  return (
    <Container width="narrow" className="py-12 sm:py-16">
      <h1 className="text-3xl text-ink">Take a name down</h1>
      <p className="mb-8 mt-4 max-w-prose text-lg leading-relaxed text-ink-soft">
        If this is you or someone close to you, enter their register number and the name comes off the list. It&rsquo;s the
        8-digit number on their mail.
      </p>
      <RemoveForm />
    </Container>
  );
}
