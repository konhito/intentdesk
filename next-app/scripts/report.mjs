import { PrismaClient } from '@prisma/client'
const db = new PrismaClient()
try {
  if (process.argv[2] === 'support') {
    console.table(await db.supportRequest.findMany({orderBy:{id:'desc'},take:50}))
  } else {
    console.table(await db.$queryRaw`
      WITH visits AS (
        SELECT day, min(day) OVER (PARTITION BY owner) AS cohort FROM workspace_day
      )
      SELECT cohort, count(*) FILTER (WHERE day=cohort)::int AS users,
        CASE WHEN cohort+1 < (now() AT TIME ZONE 'UTC')::date THEN count(*) FILTER (WHERE day=cohort+1)::int END AS day1,
        CASE WHEN cohort+7 < (now() AT TIME ZONE 'UTC')::date THEN count(*) FILTER (WHERE day=cohort+7)::int END AS day7
      FROM visits GROUP BY cohort ORDER BY cohort DESC LIMIT 30`)
  }
} finally { await db.$disconnect() }
