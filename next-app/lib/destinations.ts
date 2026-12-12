// Only carry known internal pages through sign-in and checkout.
export function accountNext(value: unknown) {
  return typeof value === 'string' && value.length <= 1024 && /^\/(app|start|settings|upgrade)(?:[?#]|$)/.test(value)
    && !/[\x00-\x1f\x7f]/.test(value) ? value : '/app'
}

export function checkoutNext(value: unknown) {
  const path = accountNext(value)
  return path === value && !path.startsWith('/upgrade') ? path : '/app?upgraded=1#inbox'
}
