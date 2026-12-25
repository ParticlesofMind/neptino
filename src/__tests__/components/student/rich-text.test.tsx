import { render } from "@testing-library/react"
import { expect, it } from "vitest"
import { RichText } from "@/components/student/rich-text"

it("keeps formatting and drops anything that could run", () => {
  const { container } = render(
    <RichText html={'<p onclick="x()">Hi <strong>there</strong></p><script>x()</script><img src=x onerror="x()"><a href="javascript:x()">bad</a><a href="https://example.com">good</a>'} />,
  )
  expect(container.querySelector("strong")?.textContent).toBe("there")
  expect(container.querySelectorAll("script, img, [onclick]")).toHaveLength(0)
  expect([...container.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual(["https://example.com"])
})
