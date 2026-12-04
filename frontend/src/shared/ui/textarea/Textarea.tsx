import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/classnames';
import { useFormField } from '../form-field';
import { fieldClass } from '../input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...rest }, ref) {
    const field = useFormField();
    return (
      <textarea
        ref={ref}
        id={field?.id}
        rows={rows}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        className={cn(fieldClass, 'resize-y py-3 leading-6 [field-sizing:content]', className)}
        {...rest}
      />
    );
  },
);
