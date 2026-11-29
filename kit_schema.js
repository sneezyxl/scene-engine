/* Checks a form against schema/form.schema.json before the engine stages it, and says what's wrong in plain words
   ("steps[1].picture is missing"), so the retry loop can hand the problems straight back to the AI.
   A small JSON Schema validator with no packages, covering what the form schema uses: type, enum, const, required,
   properties, items, min/max items, length and value, allOf, if/then/else and local $ref. Works in a page and in Node.
   SceneSchema.validate(form, schema) returns [] when the form's shape is right. */
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const TYPE_WORD = { string: 'text', number: 'a number', integer: 'a whole number', boolean: 'true or false', object: 'an object', array: 'a list', null: 'null' };
  const typeOf = v => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
  const is = (v, t) => (t === 'integer' ? Number.isInteger(v) : t === 'number' ? typeof v === 'number' && isFinite(v) : typeOf(v) === t);
  const at = (path, key) => (typeof key === 'number' ? `${path}[${key}]` : path ? `${path}.${key}` : key);
  const shown = v => (typeof v === 'string' ? `"${v.length > 30 ? v.slice(0, 30) + '…' : v}"` : JSON.stringify(v));

  function resolve(ref, top) {
    if (!ref.startsWith('#/')) throw new Error('only local $ref is supported: ' + ref);
    return ref.slice(2).split('/').reduce((o, k) => (o ? o[k.replace(/~1/g, '/').replace(/~0/g, '~')] : undefined), top);
  }

  function check(v, s, path, top, out) {
    if (!s || s === true) return;
    if (s.$ref) { check(v, resolve(s.$ref, top), path, top, out); }
    const where = path || 'the form';
    if (s.type) {
      const types = [].concat(s.type);
      if (!types.some(t => is(v, t))) { out.push(`${where} should be ${types.map(t => TYPE_WORD[t] || t).join(' or ')}, not ${TYPE_WORD[typeOf(v)] || typeOf(v)}`); return; }
    }
    if (s.const !== undefined && v !== s.const) out.push(`${where} should be ${shown(s.const)}`);
    if (s.enum && !s.enum.includes(v)) out.push(`${where} is ${shown(v)}; it should be one of: ${s.enum.join(', ')}`);
    if (typeof v === 'string') {
      if (s.minLength !== undefined && v.length < s.minLength) out.push(s.minLength === 1 ? `${where} is empty` : `${where} is too short (at least ${s.minLength} characters)`);
      if (s.maxLength !== undefined && v.length > s.maxLength) out.push(`${where} is ${v.length} characters; keep it to ${s.maxLength}`);
    }
    if (typeof v === 'number') {
      if (s.minimum !== undefined && v < s.minimum) out.push(`${where} is ${v}; the lowest is ${s.minimum}`);
      if (s.maximum !== undefined && v > s.maximum) out.push(`${where} is ${v}; the highest is ${s.maximum}`);
    }
    if (Array.isArray(v)) {
      if (s.minItems !== undefined && v.length < s.minItems) out.push(`${where} has ${v.length}; it needs at least ${s.minItems}`);
      if (s.maxItems !== undefined && v.length > s.maxItems) out.push(`${where} has ${v.length}; only ${s.maxItems} are used, so cut it to ${s.maxItems}`);
      if (s.items) v.forEach((x, i) => check(x, s.items, at(path, i), top, out));
    }
    if (typeOf(v) === 'object') {
      for (const k of s.required || []) if (v[k] === undefined) out.push(`${at(path, k)} is missing`);
      const props = s.properties || {};
      for (const [k, x] of Object.entries(v)) {
        if (props[k]) check(x, props[k], at(path, k), top, out);
        else if (s.additionalProperties === false) out.push(`${at(path, k)} isn't a field this shape uses`);
        else if (s.additionalProperties && typeof s.additionalProperties === 'object') check(x, s.additionalProperties, at(path, k), top, out);
      }
    }
    for (const sub of s.allOf || []) check(v, sub, path, top, out);
    if (s.if) { const probe = []; check(v, s.if, path, top, probe); if (!probe.length) { if (s.then) check(v, s.then, path, top, out); } else if (s.else) check(v, s.else, path, top, out); }
  }

  function validate(form, schema) {
    schema = schema || root.SceneSchema.schema;
    if (!schema) throw new Error('no schema loaded: set SceneSchema.schema to the contents of schema/form.schema.json');
    const out = []; check(form, schema, '', schema, out);
    return [...new Set(out)];
  }

  root.SceneSchema = { validate, schema: root.SceneSchema && root.SceneSchema.schema };
})();
