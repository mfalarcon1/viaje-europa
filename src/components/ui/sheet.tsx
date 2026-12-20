'use client';

import { X } from 'lucide-react';
import { Dialog as SheetPrimitive } from 'radix-ui';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;

/** Hoja inferior (bottom sheet) pensada para celular; en pantallas grandes queda centrada. */
export function SheetContent({
  title,
  description,
  children,
  className,
  footer,
  ...props
}: Omit<React.ComponentProps<typeof SheetPrimitive.Content>, 'title'> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
      <SheetPrimitive.Content
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl bg-card shadow-2xl outline-none',
          'data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in',
          className,
        )}
        {...props}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted" aria-hidden />
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-3">
          <div className="min-w-0">
            <SheetPrimitive.Title className="text-lg font-semibold leading-tight">{title}</SheetPrimitive.Title>
            {description ? (
              <SheetPrimitive.Description className="mt-1 text-sm text-muted-foreground">{description}</SheetPrimitive.Description>
            ) : (
              <SheetPrimitive.Description className="sr-only">{typeof title === 'string' ? title : 'Detalle'}</SheetPrimitive.Description>
            )}
          </div>
          <SheetPrimitive.Close className="-mr-2 -mt-1 rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label="Cerrar">
            <X className="size-5" />
          </SheetPrimitive.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer ? (
          <div className="border-t bg-card px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">{footer}</div>
        ) : (
          <div className="pb-[env(safe-area-inset-bottom)]" />
        )}
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}
