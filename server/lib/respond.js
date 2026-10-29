// Every /api answer uses one of these two shapes (see docs/api-contract.md)

export function ok(data) {
  return { ok: true, data };
}

export function fail(errors) {
  return { ok: false, errors };
}
