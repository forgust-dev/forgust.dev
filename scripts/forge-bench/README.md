# Forgust next to other forges

The figures of the "Next to the others" section of the landing page: how long Forgust, Gitea, Forgejo
and GitLab CE take to show the same pages of the same repository, and the memory each holds.

## What is measured

Each forge is started alone with Docker and its default settings (`<forge>.yml`), and given the
repository of Forgust's own benchmark (`forgust/bench`): 2,000 files, 200 commits, one file of 2,000
lines, a merge request that adds 1,000 files, and 2,000 issues. The project is private and the browser
is signed in.

`measure.mjs` then opens nine pages in Chromium (Playwright), 5 times to warm up and 30 times
measured, the browser's cache warm:

| View            | What must be on the page                                    |
| --------------- | ----------------------------------------------------------- |
| `repository`    | the list of files and the README                            |
| `file`          | the first lines of the 2,000-line file                      |
| `blame`         | those lines and the commit they come from                   |
| `commits`       | the last ten commits                                        |
| `commit`        | the five files a commit changed                             |
| `merge_request` | the first lines of the diff of the 1,000-file merge request |
| `issues`        | twenty issues of the list                                   |
| `issue`         | an issue and its description                                |
| `search`        | a search of the project's code for a name one file has      |

A page counts as shown when those texts are in elements that are drawn and a frame has been drawn
since: the same point for a forge that renders on the server and for one that fetches from its API.
Two figures are kept for each view:

- **shown**: from the start of the navigation to that point;
- **server**: the time the server took for what the page asked of it up to that point (the document
  and what scripts fetched, not static files), each request from sent to last byte, added up.

Gitea, Forgejo and GitLab load a page at each click, so a full load is what a click costs there.
Forgust changes page without loading one: it is timed both ways, a full load (`load`) and a click
(`click`: from another page of the project, freshly loaded, its router is sent to the view). The
landing page shows the click for Forgust and says what a full load takes.

`ram.sh` reads the memory of the forge's containers (`docker stats`: without the page cache) after its
run. GitLab's is high on a machine with many cores: by default it starts one Puma worker per core.

## Running it

Docker, git, python3 and curl; about 12 GB of free memory for GitLab. One forge at a time, so that
none is timed while another works:

```bash
python3 fixture.py /tmp/fixture

docker compose -f forgust.yml up -d
docker compose -f forgust.yml exec -T app forgust admin create-user --username bench \
  --email bench@example.com --password benchpassword --admin
./load-forgust.sh /tmp/fixture
./run-measure.sh forgust --out results/forgust.json
./ram.sh fb-forgust > results/forgust.ram-after-run.txt
docker compose -f forgust.yml down -v

docker compose -f gitea.yml up -d          # the same with forgejo
./load-gitea.sh gitea /tmp/fixture
./run-measure.sh gitea --out results/gitea.json
./ram.sh fb-gitea > results/gitea.ram-after-run.txt
docker compose -f gitea.yml down -v

docker compose -f gitlab.yml up -d         # a few minutes before it answers
./load-gitlab.sh /tmp/fixture
./run-measure.sh gitlab --out results/gitlab.json
./ram.sh fb-gitlab > results/gitlab.ram-after-run.txt
docker compose -f gitlab.yml down -v

./summarize.py 2026-11-29                  # writes lib/forge-bench.ts
```

`./run-measure.sh <forge> --probe` opens each view once and saves a screenshot in `probe/`, to check
that a new version of a forge still shows what is looked for; `trace.mjs` lists what a page fetches.
The versions measured are in `summarize.py`: change them there with the images.

## Limits

- One client, one machine that also runs the browser, a small repository: this says how a page feels
  to one person, not how a forge holds a load.
- A full load of a Forgust 0.8 page under a project takes 0.7 to 1.1 s where a click takes 40 to
  120 ms: each lazily loaded part of the page on the way costs about 300 ms. With those parts
  imported plainly the same loads take 70 to 200 ms.
- Code search is what each forge does with its default settings: the optional code indexer of Gitea
  and Forgejo, and GitLab's advanced search, were not set up.
- Numbers from another machine are not comparable with these.
