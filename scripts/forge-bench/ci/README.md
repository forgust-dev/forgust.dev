# CI next to the other forges

The same pipelines on Forgust, GitLab CE, Gitea and Forgejo, each run by its own runner: the time
from `git push` to the pipeline done.

## How each forge runs them

Each forge is started as for the pages (`../<forge>.yml`), with its URL on this machine's address
(`<forge>.ci.yml`, `BENCH_HOST`) so that the jobs' containers reach it, and Actions turned on for
Gitea and Forgejo. Its runner runs as its documentation has it: a container with the Docker socket,
Docker executor, 8 jobs at once, images pulled only when missing, its default network.

| Forge     | Runner                 | Workflow                                        |
| --------- | ---------------------- | ----------------------------------------------- |
| Forgust   | forgust-runner 0.13.1  | `.forgust/workflows/bench.yml`                  |
| GitLab CE | gitlab-runner 19.6.2   | `.gitlab-ci.yml`                                |
| Gitea     | gitea-runner 6.2.1     | `.github/workflows/bench.yml`, GitHub's actions |
| Forgejo   | forgejo-runner 12.13.3 | the same                                        |

Every job runs in one image, `image.Dockerfile` (Node, which GitHub-style actions need, git and
`redis-cli`), from a registry on this machine. `ci.py` writes each scenario in each forge's format:

| Scenario   | The pipeline                                                                                                          |
| ---------- | --------------------------------------------------------------------------------------------------------------------- |
| `echo`     | one job, `echo hello`                                                                                                 |
| `checkout` | one job in the fixture's repository (2,000 files), checked out at depth 1                                             |
| `cache`    | one job that restores a cache of 200 MB, and saves it                                                                 |
| `chain`    | four jobs in a row, each passing a 10 MB artifact on to the next                                                      |
| `tests`    | a test suite in 4 shards (a matrix), each with a Valkey service waited on by its health check, writing a JUnit report |
| `fanout`   | 20 jobs of `sleep 2`, more than the runner takes at once                                                              |

Caches, artifacts and reports go where each forge keeps them: Forgust's own, GitLab's runner cache
and artifacts, `actions/cache` and `actions/upload-artifact@v3` on Gitea and Forgejo (`@v4` only
works with github.com).

## What is timed

A repository per scenario gets a first pipeline, not counted: images pulled, caches filled. Then
10 empty commits are pushed, one pipeline at a time, and each is timed by the client, the same way on
every forge: from the start of `git push` until a poll of the forge's API (every 100 ms) sees the
pipeline succeeded. The landing page shows the median.

## Running it

```bash
ci/run.sh forgust     # or gitlab, gitea, forgejo; from scripts/forge-bench
```

It starts the forge and its runner, runs `ci.py`, writes `results/ci-<forge>.json`, and takes
everything down. `--only echo,tests` and `--runs 3` go to `ci.py`.

## Limits

- One runner per forge, on the machine of the forge: what a team with a small instance sees, not
  how a forge schedules a fleet.
- Each runner with its defaults otherwise; GitLab's could keep a distributed cache, the Actions
  runners could get a pre-built image with the actions in it.
- A job's own work is the same everywhere and small on purpose: the times are mostly what the
  forge and its runner add around it.
