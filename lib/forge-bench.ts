// Written by scripts/forge-bench/summarize.py from its results: not edited by hand.
// Times in milliseconds (the median), memory in MiB.
export const forgeBench = {
  date: '2026-11-29',
  runs: 30,
  forges: [
    {
      id: 'forgust',
      name: 'Forgust',
      version: '0.8.0',
      ram: 257,
    },
    {
      id: 'gitea',
      name: 'Gitea',
      version: '28.4.0',
      ram: 331,
    },
    {
      id: 'forgejo',
      name: 'Forgejo',
      version: '17.0.2',
      ram: 339,
    },
    {
      id: 'gitlab',
      name: 'GitLab CE',
      version: '19.6.2',
      ram: 10670,
    },
  ],
  views: [
    {
      id: 'repository',
      label: 'Repository home, with its README',
      shown: {
        forgust: 43,
        gitea: 84,
        forgejo: 94,
        gitlab: 399,
      },
      server: {
        forgust: 19,
        gitea: 57,
        forgejo: 69,
        gitlab: 535,
      },
      forgustLoad: 708,
    },
    {
      id: 'file',
      label: 'A 2,000-line file, highlighted',
      shown: {
        forgust: 67,
        gitea: 585,
        forgejo: 578,
        gitlab: 409,
      },
      server: {
        forgust: 14,
        gitea: 495,
        forgejo: 486,
        gitlab: 510,
      },
      forgustLoad: 740,
    },
    {
      id: 'blame',
      label: 'Blame of that file',
      shown: {
        forgust: 74,
        gitea: 638,
        forgejo: 710,
        gitlab: 397,
      },
      server: {
        forgust: 10,
        gitea: 544,
        forgejo: 611,
        gitlab: 498,
      },
      forgustLoad: 742,
    },
    {
      id: 'commits',
      label: 'Commit history',
      shown: {
        forgust: 48,
        gitea: 109,
        forgejo: 135,
        gitlab: 442,
      },
      server: {
        forgust: 6,
        gitea: 56,
        forgejo: 78,
        gitlab: 300,
      },
      forgustLoad: 697,
    },
    {
      id: 'commit',
      label: 'A commit and its diff',
      shown: {
        forgust: 44,
        gitea: 126,
        forgejo: 122,
        gitlab: 326,
      },
      server: {
        forgust: 5,
        gitea: 109,
        forgejo: 93,
        gitlab: 142,
      },
      forgustLoad: 684,
    },
    {
      id: 'merge_request',
      label: 'Diff of a 1,000-file merge request',
      shown: {
        forgust: 120,
        gitea: 310,
        forgejo: 250,
        gitlab: 376,
      },
      server: {
        forgust: 6,
        gitea: 272,
        forgejo: 158,
        gitlab: 125,
      },
      forgustLoad: 1117,
    },
    {
      id: 'issues',
      label: 'Issue list of 2,000 issues',
      shown: {
        forgust: 44,
        gitea: 94,
        forgejo: 90,
        gitlab: 522,
      },
      server: {
        forgust: 4,
        gitea: 39,
        forgejo: 34,
        gitlab: 1123,
      },
      forgustLoad: 989,
    },
    {
      id: 'issue',
      label: 'An issue',
      shown: {
        forgust: 42,
        gitea: 123,
        forgejo: 126,
        gitlab: 445,
      },
      server: {
        forgust: 6,
        gitea: 83,
        forgejo: 90,
        gitlab: 274,
      },
      forgustLoad: 994,
    },
    {
      id: 'search',
      label: 'Code search in the project',
      shown: {
        forgust: 37,
        gitea: 130,
        forgejo: 135,
        gitlab: 182,
      },
      server: {
        forgust: 20,
        gitea: 109,
        forgejo: 116,
        gitlab: 93,
      },
      forgustLoad: 55,
    },
  ],
} as const;
