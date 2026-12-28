// Error that carries the HTTP status the controller should respond with

const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

module.exports = httpError;
