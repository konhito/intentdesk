export async function POST() {
  return Response.json({ error: 'All features are free. Checkout is disabled.' }, { status: 403 })
}
