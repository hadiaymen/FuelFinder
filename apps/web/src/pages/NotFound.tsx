import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <p className="font-serif text-6xl font-bold text-brand-espresso">404</p>
      <h1 className="mt-2 text-xl font-semibold">This page doesn&apos;t exist</h1>
      <p className="mt-1 text-brand-mocha">
        The link you followed may be broken, or the page may have moved.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Back to home</Link>
      </Button>
    </div>
  );
}
