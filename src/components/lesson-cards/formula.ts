/** Works out the formulas teachers write in a model card. Nothing is run as code: only the grammar below is understood. */

export type Scope = Record<string, number>
export type Formula = (scope: Scope) => number

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  min: Math.min,
  max: Math.max,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  abs: Math.abs,
  sqrt: Math.sqrt,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  exp: Math.exp,
  ln: Math.log,
}

const OPERATORS: Record<string, { level: number; apply: (a: number, b: number) => number }> = {
  "<=": { level: 1, apply: (a, b) => Number(a <= b) },
  ">=": { level: 1, apply: (a, b) => Number(a >= b) },
  "=": { level: 1, apply: (a, b) => Number(a === b) },
  "<": { level: 1, apply: (a, b) => Number(a < b) },
  ">": { level: 1, apply: (a, b) => Number(a > b) },
  "+": { level: 2, apply: (a, b) => a + b },
  "-": { level: 2, apply: (a, b) => a - b },
  "*": { level: 3, apply: (a, b) => a * b },
  "/": { level: 3, apply: (a, b) => a / b },
}

const TOKEN = /\s*(\d+(?:\.\d+)?|\.\d+|[A-Za-z_][A-Za-z0-9_]*|<=|>=|==|[-+*/^(),<>=])/y

function tokenize(text: string): string[] {
  const source = text.trimEnd()
  const tokens: string[] = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < source.length) {
    const at = TOKEN.lastIndex
    const match = TOKEN.exec(source)
    if (!match) throw new Error(`"${source.slice(at).trim()[0]}" can't be used in a formula`)
    tokens.push(match[1] === "==" ? "=" : match[1])
  }
  return tokens
}

/** Throws an Error with a message a teacher can act on. */
export function compileFormula(text: string, names: readonly string[]): Formula {
  const tokens = tokenize(text)
  let at = 0

  const expect = (token: string) => {
    if (tokens[at] !== token) throw new Error(`"${token}" is missing`)
    at += 1
  }

  function operand(): Formula {
    const token = tokens[at++]
    if (token === undefined) throw new Error("The formula is not finished")
    if (token === "(") {
      const inner = expression(1)
      expect(")")
      return inner
    }
    if (/^[\d.]/.test(token)) {
      const value = Number(token)
      return () => value
    }
    if (!/^[A-Za-z_]/.test(token)) throw new Error(`"${token}" is in the wrong place`)
    if (tokens[at] === "(") {
      const apply = Object.hasOwn(FUNCTIONS, token) ? FUNCTIONS[token] : null
      if (!apply) throw new Error(`"${token}" is not a function you can use`)
      at += 1
      const args = [expression(1)]
      while (tokens[at] === ",") {
        at += 1
        args.push(expression(1))
      }
      expect(")")
      return (scope) => apply(...args.map((arg) => arg(scope)))
    }
    if (token === "pi" && !names.includes(token)) return () => Math.PI
    if (!names.includes(token)) throw new Error(`"${token}" is not one of your names`)
    return (scope) => scope[token]
  }

  function power(): Formula {
    const base = operand()
    if (tokens[at] !== "^") return base
    at += 1
    const exponent = signed()
    return (scope) => base(scope) ** exponent(scope)
  }

  function signed(): Formula {
    if (tokens[at] !== "-") return power()
    at += 1
    const value = signed()
    return (scope) => -value(scope)
  }

  function expression(level: number): Formula {
    let left = signed()
    for (;;) {
      const operator = OPERATORS[tokens[at]]
      if (!operator || operator.level < level) return left
      at += 1
      const before = left
      const right = expression(operator.level + 1)
      left = (scope) => operator.apply(before(scope), right(scope))
    }
  }

  const formula = expression(1)
  if (at < tokens.length) throw new Error(`"${tokens[at]}" is in the wrong place`)
  return formula
}
