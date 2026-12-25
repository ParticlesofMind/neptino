import { NextResponse } from "next/server"

/** Lets iPhones open class links in the Neptino app. Apple fetches it from here when the app is installed. */
export const dynamic = "force-static"

export function GET() {
  return NextResponse.json({
    applinks: { details: [{ appIDs: ["3FLD9UYVVR.com.particlesofmind.neptino"], components: [{ "/": "/join/*" }] }] },
    webcredentials: { apps: ["3FLD9UYVVR.com.particlesofmind.neptino"] },
  })
}
