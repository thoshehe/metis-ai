import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FormError } from '../components/metis/ui/FormError';

describe('FormError', () => {
  it('renders role="alert" with message and icon', () => {
    render(<FormError id="task-title-error" message="Task title is required" />);

    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveAttribute('id', 'task-title-error');
    expect(alert).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('Task title is required')).toBeInTheDocument();
  });

  it('renders nothing when message is empty or null', () => {
    const { container: c1 } = render(<FormError message="" />);
    expect(c1).toBeEmptyDOMElement();

    const { container: c2 } = render(<FormError message={null} />);
    expect(c2).toBeEmptyDOMElement();
  });
});
