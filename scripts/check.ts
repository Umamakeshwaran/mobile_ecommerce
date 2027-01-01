import { openDatabase, run } from "./database";

// npm run db:check   tests DATABASE_URL without changing anything
run(async () => {
  const { version, others, close } = await openDatabase();
  await close();
  console.log(`Connected to SQL Server ${version}.`);
  if (others) console.log(`The database also has ${others} other table(s). The shop uses its own "shop" schema and leaves them alone.`);
});
