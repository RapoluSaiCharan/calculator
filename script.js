const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const keypad = document.querySelector(".keypad");

let expression = "";
let hasError = false;

const operatorPattern = /[+\-*/^]$/;
const supportedInput = /^[0-9+\-*/^().]$/;
const scientificStartPattern = /(asin|acos|atan|sin|cos|tan|sqrt|log|ln)\($/;
const tokenDeletePatterns = ["sqrt(", "asin(", "acos(", "atan(", "sin(", "cos(", "tan(", "log(", "ln(", "pi"];

const scientificFunctions = {
  sin: (value) => Math.sin((value * Math.PI) / 180),
  cos: (value) => Math.cos((value * Math.PI) / 180),
  tan: (value) => Math.tan((value * Math.PI) / 180),
  asin: (value) => {
    if (value < -1 || value > 1) {
      throw new Error("Invalid asin");
    }
    return (Math.asin(value) * 180) / Math.PI;
  },
  acos: (value) => {
    if (value < -1 || value > 1) {
      throw new Error("Invalid acos");
    }
    return (Math.acos(value) * 180) / Math.PI;
  },
  atan: (value) => (Math.atan(value) * 180) / Math.PI,
  sqrt: (value) => {
    if (value < 0) {
      throw new Error("Negative root");
    }
    return Math.sqrt(value);
  },
  log: (value) => {
    if (value <= 0) {
      throw new Error("Invalid log");
    }
    return Math.log10(value);
  },
  ln: (value) => {
    if (value <= 0) {
      throw new Error("Invalid ln");
    }
    return Math.log(value);
  },
};

function updateDisplay() {
  if (hasError) {
    expressionDisplay.textContent = "0";
    resultDisplay.textContent = "Error";
    return;
  }

  expressionDisplay.textContent = formatExpressionDisplay(expression);
  resultDisplay.textContent = getPreview();
}

function formatExpressionDisplay(rawExpression) {
  if (!rawExpression) {
    return "0";
  }

  return rawExpression
    .replace(/\*/g, "\u00D7")
    .replace(/\//g, "\u00F7")
    .replace(/sqrt\(/g, "\u221A(")
    .replace(/asin\(/g, "sin\u207B\u00B9(")
    .replace(/acos\(/g, "cos\u207B\u00B9(")
    .replace(/atan\(/g, "tan\u207B\u00B9(")
    .replace(/pi/g, "\u03C0");
}

function getPreview() {
  if (!expression) {
    return "0";
  }

  const trimmed = sanitizeExpression(expression);
  if (!trimmed) {
    return "0";
  }

  try {
    const value = evaluate(trimmed);
    return formatNumber(value);
  } catch {
    return "Waiting...";
  }
}

function formatNumber(value) {
  if (!Number.isFinite(value)) {
    return "Error";
  }

  const rounded = Math.round((value + Number.EPSILON) * 1000000000) / 1000000000;
  const absValue = Math.abs(rounded);

  if (absValue >= 1e9 || (absValue > 0 && absValue < 1e-6)) {
    return rounded.toExponential(6).replace(/\.?0+e/, "e");
  }

  return String(rounded);
}

function evaluate(rawExpression) {
  if (!/^[\d+\-*/^().\s_a-z]+$/i.test(rawExpression)) {
    throw new Error("Unsupported expression");
  }

  const preparedExpression = rawExpression.replace(/\^/g, "**");
  const result = Function(
    "sin",
    "cos",
    "tan",
    "asin",
    "acos",
    "atan",
    "sqrt",
    "log",
    "ln",
    "pi",
    "e",
    `"use strict"; return (${preparedExpression});`
  )(
    scientificFunctions.sin,
    scientificFunctions.cos,
    scientificFunctions.tan,
    scientificFunctions.asin,
    scientificFunctions.acos,
    scientificFunctions.atan,
    scientificFunctions.sqrt,
    scientificFunctions.log,
    scientificFunctions.ln,
    Math.PI,
    Math.E
  );

  if (!Number.isFinite(result)) {
    throw new Error("Invalid result");
  }

  return result;
}

function appendValue(value) {
  if (hasError) {
    hasError = false;
    expression = "";
  }

  if (value === ".") {
    appendDecimal();
    return;
  }

  if (/^[+\-*/^]$/.test(value)) {
    appendOperator(value);
    return;
  }

  if (value === "(") {
    appendOpenParenthesis();
    return;
  }

  if (value === ")") {
    appendCloseParenthesis();
    return;
  }

  if (/^(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|sqrt\(|log\(|ln\(|pi|e)$/.test(value)) {
    appendScientificValue(value);
    return;
  }

  if (expression === "0" && /^\d+$/.test(value)) {
    expression = value;
  } else {
    expression += value;
  }
}

function appendScientificValue(value) {
  if (!expression || operatorPattern.test(expression) || expression.endsWith("(")) {
    expression += value;
    return;
  }

  if (/[\d).a-z]$/i.test(expression)) {
    expression += `*${value}`;
    return;
  }

  expression += value;
}

function appendDecimal() {
  const currentChunk = expression.match(/(\d*\.?\d*)$/)?.[0] ?? "";

  if (currentChunk.includes(".")) {
    return;
  }

  if (!expression || operatorPattern.test(expression) || expression.endsWith("(")) {
    expression += "0.";
    return;
  }

  if (/[a-z)]$/i.test(expression)) {
    expression += "*0.";
    return;
  }

  expression += ".";
}

function appendOperator(operator) {
  if (!expression) {
    if (operator === "-") {
      expression = "-";
    }
    return;
  }

  if (expression.endsWith("(")) {
    if (operator === "-") {
      expression += operator;
    }
    return;
  }

  if (operatorPattern.test(expression)) {
    expression = expression.slice(0, -1) + operator;
    return;
  }

  expression += operator;
}

function appendOpenParenthesis() {
  if (!expression || operatorPattern.test(expression) || expression.endsWith("(")) {
    expression += "(";
    return;
  }

  if (/[a-z0-9.)]$/i.test(expression)) {
    expression += "*(";
  }
}

function appendCloseParenthesis() {
  const opens = (expression.match(/\(/g) || []).length;
  const closes = (expression.match(/\)/g) || []).length;

  if (opens <= closes || operatorPattern.test(expression) || expression.endsWith("(")) {
    return;
  }

  expression += ")";
}

function clearAll() {
  expression = "";
  hasError = false;
}

function deleteLast() {
  if (hasError) {
    clearAll();
    return;
  }

  const tokenToDelete = tokenDeletePatterns.find((token) => expression.endsWith(token));
  if (tokenToDelete) {
    expression = expression.slice(0, -tokenToDelete.length);
    return;
  }

  expression = expression.slice(0, -1);
}

function toggleSign() {
  if (hasError) {
    clearAll();
  }

  if (!expression) {
    expression = "-";
    return;
  }

  if (expression.endsWith("(")) {
    expression += "-";
    return;
  }

  const match = expression.match(/(-?\d*\.?\d+)$/);
  if (!match) {
    if (operatorPattern.test(expression)) {
      expression += "-";
    }
    return;
  }

  const number = match[0];
  const toggled = number.startsWith("-") ? number.slice(1) : `-${number}`;
  expression = `${expression.slice(0, -number.length)}${toggled}`;
}

function percentify() {
  if (hasError) {
    clearAll();
  }

  const match = expression.match(/(-?\d*\.?\d+)$/);
  if (!match) {
    return;
  }

  const number = Number(match[0]);
  const percentValue = formatNumber(number / 100);
  expression = `${expression.slice(0, -match[0].length)}${percentValue}`;
}

function squareLastValue() {
  if (hasError) {
    clearAll();
  }

  if (!expression || operatorPattern.test(expression) || expression.endsWith("(")) {
    return;
  }

  expression += "^2";
}

function calculate() {
  const trimmed = sanitizeExpression(expression);
  if (!trimmed) {
    return;
  }

  try {
    expression = formatNumber(evaluate(trimmed));
    hasError = false;
  } catch {
    expression = "";
    hasError = true;
  }
}

function sanitizeExpression(rawExpression) {
  const withoutTrailingOperator = rawExpression.replace(operatorPattern, "");
  const withoutDanglingFunction = withoutTrailingOperator.replace(scientificStartPattern, "");
  const balance =
    (withoutDanglingFunction.match(/\(/g) || []).length -
    (withoutDanglingFunction.match(/\)/g) || []).length;

  return balance > 0 ? withoutDanglingFunction + ")".repeat(balance) : withoutDanglingFunction;
}

keypad.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target || target.disabled) {
    return;
  }

  const { action, value } = target.dataset;

  if (value) {
    appendValue(value);
  } else if (action === "clear") {
    clearAll();
  } else if (action === "delete") {
    deleteLast();
  } else if (action === "toggle-sign") {
    toggleSign();
  } else if (action === "percent") {
    percentify();
  } else if (action === "square") {
    squareLastValue();
  } else if (action === "calculate") {
    calculate();
  }

  updateDisplay();
});

window.addEventListener("keydown", (event) => {
  const { key } = event;

  if (supportedInput.test(key)) {
    appendValue(key);
    updateDisplay();
    return;
  }

  if (key === "%") {
    percentify();
    updateDisplay();
    return;
  }

  if (key === "Enter" || key === "=") {
    event.preventDefault();
    calculate();
    updateDisplay();
    return;
  }

  if (key === "Backspace") {
    deleteLast();
    updateDisplay();
    return;
  }

  if (key === "Escape") {
    clearAll();
    updateDisplay();
  }
});

updateDisplay();
