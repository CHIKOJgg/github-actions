function validate(schema) {
  return (req, res, next) => {
    const errors = [];

    for (const [field, rules] of Object.entries(schema)) {
      const value = req.body[field];
      for (const rule of rules) {
        const error = rule(value, field);
        if (error) {
          errors.push(error);
          break;
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ ok: false, error: errors.join('; ') });
    }
    next();
  };
}

const required = (value, field) => {
  if (value === undefined || value === null || value === '') {
    return `${field} is required`;
  }
  return null;
};

const isIn = (allowed) => (value, field) => {
  if (value !== undefined && !allowed.includes(value)) {
    return `${field} must be one of: ${allowed.join(', ')}`;
  }
  return null;
};

const isString = (value, field) => {
  if (value !== undefined && typeof value !== 'string') {
    return `${field} must be a string`;
  }
  return null;
};

const isNumber = (value, field) => {
  if (value !== undefined && (typeof value !== 'number' || isNaN(value))) {
    return `${field} must be a number`;
  }
  return null;
};

module.exports = { validate, required, isIn, isString, isNumber };
