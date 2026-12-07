'use client';

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from 'react';

import { CheckCircle } from '@medusajs/icons';

import { Card } from '@/components/atoms/Card/Card'
import { cn } from '@/lib/utils';

function validatePassword(password: string) {
  const errors = {
    tooShort: password.length < 8,
    noLower: !/[a-z]/.test(password),
    noUpper: !/[A-Z]/.test(password),
    noDigit: !/[0-9]/.test(password),
    noSymbol: !/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\\/~`]/.test(password)
  };

  return {
    isValid: !Object.values(errors).some(Boolean),
    errors
  };
}

export const PasswordValidator = ({
  password,
  setError
}: {
  password: string;
  setError: (error: any) => void;
}) => {
  const [newPasswordError, setNewPasswordError] = useState({
    isValid: false,
    lower: false,
    upper: false,
    '8chars': false,
    digit: false,
    symbol: false
  });

  useEffect(() => {
    const validation = validatePassword(password);

    setError({
      isValid: validation.isValid,
      lower: validation.errors.noLower,
      upper: validation.errors.noUpper,
      '8chars': validation.errors.tooShort,
      digit: validation.errors.noDigit,
      symbol: validation.errors.noSymbol
    });
    setNewPasswordError({
      isValid: validation.isValid,
      lower: validation.errors.noLower,
      upper: validation.errors.noUpper,
      '8chars': validation.errors.tooShort,
      digit: validation.errors.noDigit,
      symbol: validation.errors.noSymbol
    });
  }, [password]);
  // Gris hasta que empiece a escribir: en rojo con el campo vacío parecía un
  // error antes de hacer nada (ronda 4 con 20 celulares, Sofía).
  const vacio = !password;
  const color = (falla: boolean) => (vacio ? 'text-[#6B6A63]' : falla ? 'text-red-700' : 'text-green-700');
  return (
    <Card className="p-4">
      <p
        className={cn(
          'label-md mb-2 flex items-center gap-2',
          color(newPasswordError['8chars'])
        )}
      >
        <CheckCircle /> <T>Al menos 8 caracteres</T>
      </p>
      <p
        className={cn(
          'label-md mb-2 flex items-center gap-2',
          color(newPasswordError['lower'])
        )}
      >
        <CheckCircle /> <T>Una minúscula</T>
      </p>
      <p
        className={cn(
          'label-md mb-2 flex items-center gap-2',
          color(newPasswordError['upper'])
        )}
      >
        <CheckCircle /> <T>Una mayúscula</T>
      </p>
      <p
        className={cn(
          'label-md mb-2 flex items-center gap-2',
          color(newPasswordError['digit'])
        )}
      >
        <CheckCircle /> <T>Un número</T>
      </p>
      <p
        className={cn(
          'label-md mb-2 flex items-center gap-2',
          color(newPasswordError['symbol'])
        )}
      >
        <CheckCircle /> <T>Un símbolo (por ejemplo _ . ! @ #)</T>
      </p>
    </Card>
  );
};
