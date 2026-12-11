export interface LoginFormValues {
  email: string;
  password: string;
}

export interface LoginFormErrors {
  email?: string;
  password?: string;
}

export interface RegisterFormValues {
  name: string;
  email: string;
  password: string;
}

export interface RegisterFormErrors {
  name?: string;
  email?: string;
  password?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginForm(values: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const trimmedEmail = values.email.trim();

  if (
    !trimmedEmail ||
    !EMAIL_REGEX.test(trimmedEmail) ||
    trimmedEmail.length > 255
  ) {
    errors.email = 'Please enter a valid email address';
  }

  if (!values.password || values.password.length === 0) {
    errors.password = 'Password is required';
  } else if (values.password.length > 128) {
    errors.password = 'Password must be at most 128 characters';
  }

  return errors;
}

export function validateRegisterForm(
  values: RegisterFormValues
): RegisterFormErrors {
  const errors: RegisterFormErrors = {};
  const trimmedName = values.name.trim();
  const trimmedEmail = values.email.trim();

  if (!trimmedName) {
    errors.name = 'Name is required';
  } else if (trimmedName.length > 100) {
    errors.name = 'Name must be at most 100 characters';
  }

  if (
    !trimmedEmail ||
    !EMAIL_REGEX.test(trimmedEmail) ||
    trimmedEmail.length > 255
  ) {
    errors.email = 'Please enter a valid email address';
  }

  if (!values.password) {
    errors.password = 'Password must be at least 8 characters long';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long';
  } else if (values.password.length > 128) {
    errors.password = 'Password must be at most 128 characters';
  } else if (values.password.trim().length === 0) {
    errors.password = 'Password cannot be whitespace only';
  }

  return errors;
}
