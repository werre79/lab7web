export function baseUrlOf(req) {
  return `${req.protocol}://${req.get('host')}`;
}

export function serializeItem(row, baseUrl, { includePhoto = true } = {}) {
  const item = {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
  if (includePhoto) item.photoUrl = row.photo_filename ? `${baseUrl}/inventory/${row.id}/photo` : null;
  return item;
}
