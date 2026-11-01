import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SegmentedControl } from '../components/metis/ui/SegmentedControl';

function StatefulSegmentedControl({
  initialValue = 'medium',
  hasDisabledOption = false,
  onChangeSpy,
}: {
  initialValue?: 'low' | 'medium' | 'high';
  hasDisabledOption?: boolean;
  onChangeSpy?: (val: 'low' | 'medium' | 'high') => void;
}) {
  const [value, setValue] = useState<'low' | 'medium' | 'high'>(initialValue);

  return (
    <SegmentedControl<'low' | 'medium' | 'high'>
      label="Priority"
      value={value}
      onChange={(v) => {
        setValue(v);
        onChangeSpy?.(v);
      }}
      options={[
        { value: 'low', label: 'Low' },
        { value: 'medium', label: 'Medium', disabled: hasDisabledOption },
        { value: 'high', label: 'High' },
      ]}
    />
  );
}

describe('SegmentedControl', () => {
  it('renders radiogroup with radio buttons and correct aria-checked', () => {
    render(<StatefulSegmentedControl initialValue="low" />);
    const radiogroup = screen.getByRole('radiogroup');
    expect(radiogroup).toBeInTheDocument();

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    expect(radios[1]).toHaveAttribute('aria-checked', 'false');
    expect(radios[2]).toHaveAttribute('aria-checked', 'false');
  });

  it('selects option on click', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StatefulSegmentedControl initialValue="low" onChangeSpy={onChange} />);

    const highRadio = screen.getByRole('radio', { name: 'High' });
    await user.click(highRadio);

    expect(onChange).toHaveBeenCalledWith('high');
    expect(highRadio).toHaveAttribute('aria-checked', 'true');
  });

  it('navigates with ArrowRight and ArrowLeft keyboard keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StatefulSegmentedControl initialValue="low" onChangeSpy={onChange} />);

    const lowRadio = screen.getByRole('radio', { name: 'Low' });
    lowRadio.focus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('medium');
    const mediumRadio = screen.getByRole('radio', { name: 'Medium' });
    expect(mediumRadio).toHaveAttribute('aria-checked', 'true');
    expect(mediumRadio).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('high');
    const highRadio = screen.getByRole('radio', { name: 'High' });
    expect(highRadio).toHaveAttribute('aria-checked', 'true');
    expect(highRadio).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(mediumRadio).toHaveAttribute('aria-checked', 'true');
    expect(mediumRadio).toHaveFocus();
  });

  it('navigates with Home and End keyboard keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StatefulSegmentedControl initialValue="medium" onChangeSpy={onChange} />);

    const mediumRadio = screen.getByRole('radio', { name: 'Medium' });
    mediumRadio.focus();

    await user.keyboard('{Home}');
    expect(onChange).toHaveBeenCalledWith('low');
    const lowRadio = screen.getByRole('radio', { name: 'Low' });
    expect(lowRadio).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('{End}');
    expect(onChange).toHaveBeenCalledWith('high');
    const highRadio = screen.getByRole('radio', { name: 'High' });
    expect(highRadio).toHaveAttribute('aria-checked', 'true');
  });
});
