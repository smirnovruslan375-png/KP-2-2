import { HttpError, json, body, text } from './http.js';

const statuses = ['todo', 'in_progress', 'done'];
const priorities = ['low', 'medium', 'high'];

function choice(value, values) {
  if (!values.includes(value)) {
    throw new HttpError(400, 'Invalid value');
  }

  return value;
}

function values(table, data) {
  if (table === 'projects') {
    return [
      text(data.name, 100),
      text(data.description ?? '', 2000, false),
    ];
  }

  const projectId = data.projectId ?? data.project_id ?? null;

  if (
    projectId !== null &&
    (typeof projectId !== 'string' ||
      !projectId.trim() ||
      projectId.length > 100)
  ) {
    throw new HttpError(400, 'Invalid project');
  }

  return [
    text(data.title, 150),
    text(data.description ?? '', 2000, false),
    choice(data.status ?? 'todo', statuses),
    choice(data.priority ?? 'medium', priorities),
    projectId,
  ];
}

export async function resourceRoute(request, db, path, owner) {
  const match = path.match(
    /^\/api\/(tasks|projects)(?:\/([^/]+))?$/
  );

  if (!match) {
    throw new HttpError(404, 'Not found');
  }

  const [, table, rawId] = match;
  const id = rawId ?? null;
  const method = request.method;

  const fields = table === 'projects'
    ? ['name', 'description']
    : ['title', 'description', 'status', 'priority', 'projectId'];

  const timestamp = new Date().toISOString();

  if (method === 'GET' && id === null) {
    const conditions = ['owner_id = ?'];
    const params = [owner];

    if (table === 'tasks') {
      const url = new URL(request.url);
      const status = url.searchParams.get('status');
      const q = url.searchParams.get('q');

      if (status) {
        conditions.push('status = ?');
        params.push(choice(status, statuses));
      }

      if (q) {
        conditions.push('instr(lower(title), lower(?)) > 0');
        params.push(q);
      }
    }

    const { results } = await db.prepare(`
      SELECT * FROM ${table}
      WHERE ${conditions.join(' AND ')}
      ORDER BY createdAt DESC
    `).bind(...params).all();

    return json(results);
  }

  if (method === 'GET' && id !== null) {
    const row = await db.prepare(`
      SELECT * FROM ${table}
      WHERE id = ? AND owner_id = ?
    `).bind(id, owner).first();

    if (!row) {
      throw new HttpError(404, 'Not found');
    }

    return json(row);
  }

  if (method === 'POST' && id === null) {
    const data = await body(request);
    const v = values(table, data);
    const newId = crypto.randomUUID();

    const columns = [
      'id',
      ...fields,
      'owner_id',
      'createdAt',
      'updatedAt',
    ];

    const placeholders = columns.map(() => '?').join(', ');

    const params = [
      newId,
      ...v,
      owner,
      timestamp,
      timestamp,
    ];

    const projectId = table === 'tasks' ? v[4] : null;

    let guard = '';

    if (table === 'tasks') {
      guard = `
        WHERE ? IS NULL OR EXISTS (
          SELECT 1 FROM projects
          WHERE id = ? AND owner_id = ?
        )
      `;

      params.push(projectId, projectId, owner);
    }

    const row = await db.prepare(`
      INSERT INTO ${table} (${columns.join(', ')})
      SELECT ${placeholders}
      ${guard}
      RETURNING *
    `).bind(...params).first();

    if (!row) {
      throw new HttpError(404, 'Project not found');
    }

    return json(row, 201);
  }

  if (method === 'PUT' && id !== null) {
    const existing = await db.prepare(`
      SELECT id FROM ${table}
      WHERE id = ? AND owner_id = ?
    `).bind(id, owner).first();

    if (!existing) {
      throw new HttpError(404, 'Not found');
    }

    const data = await body(request);
    const v = values(table, data);

    const assignments = fields.map(
      field => `${field} = ?`
    ).join(', ');

    const params = [...v, timestamp, id, owner];

    let guard = '';

    if (table === 'tasks') {
      const projectId = v[4];

      guard = `
        AND (? IS NULL OR EXISTS (
          SELECT 1 FROM projects
          WHERE id = ? AND owner_id = ?
        ))
      `;

      params.push(projectId, projectId, owner);
    }

    const row = await db.prepare(`
      UPDATE ${table}
      SET ${assignments}, updatedAt = ?
      WHERE id = ? AND owner_id = ?
      ${guard}
      RETURNING *
    `).bind(...params).first();

    if (!row) {
      throw new HttpError(404, 'Resource or project not found');
    }

    return json(row);
  }

  if (method === 'DELETE' && id !== null) {
    if (table === 'projects') {
      const result = await db.prepare(`
        DELETE FROM projects
        WHERE id = ? AND owner_id = ?
        AND NOT EXISTS (
          SELECT 1 FROM tasks WHERE projectId = projects.id
        )
      `).bind(id, owner).run();

      if (!result.meta.changes) {
        const project = await db.prepare(`
          SELECT id FROM projects
          WHERE id = ? AND owner_id = ?
        `).bind(id, owner).first();

        if (!project) {
          throw new HttpError(404, 'Not found');
        }

        throw new HttpError(409, 'Project is not empty');
      }

      return json({ ok: true });
    }

    const result = await db.prepare(`
      DELETE FROM tasks
      WHERE id = ? AND owner_id = ?
    `).bind(id, owner).run();

    if (!result.meta.changes) {
      throw new HttpError(404, 'Not found');
    }

    return json({ ok: true });
  }

  throw new HttpError(405, 'Method not allowed');
}