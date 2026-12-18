# Contributing

Thanks for helping! Bug reports, ideas and pull requests are welcome.

1. Follow **Local development** in the README.
2. Make your change. Keep the interface simple: people use this in the fish room on their phones.
3. Database changes go in a **new** file in `migrations/` (e.g. `0002_add_genotype.sql`). Never edit a migration that has already been released.
4. Run the checks before opening a pull request:

   ```bash
   npm run lint
   npm run typecheck
   TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/zebrafish_test npm test
   ```

   The test database is wiped on every run; never point `TEST_DATABASE_URL` at real data.
