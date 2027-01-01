import { openDatabase, run } from "./database";

// npm run db:check   tests DATABASE_URL without changing anything
run(async () => {
  const { serverVersion, close } = await openDatabase();
  await close();
  console.log(`Connected to MySQL ${serverVersion}.`);
});
