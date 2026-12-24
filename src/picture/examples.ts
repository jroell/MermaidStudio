export type Example = { id: string; name: string; code: string };

/** What a first visit shows. */
export const FLOWCHART: Example = {
  id: 'flowchart',
  name: 'Flowchart',
  code: `flowchart TD
    idea([Rough idea]) --> draft[Write the diagram]
    draft --> check{Reads well?}
    check -->|Not yet| draft
    check -->|Yes| look[Pick a style]
    look --> picture[(PNG or SVG)]
    look --> link[Share link]`,
};

export const EXAMPLES: readonly Example[] = [
  FLOWCHART,
  {
    id: 'sequence',
    name: 'Sequence',
    code: `sequenceDiagram
    actor You
    participant Browser
    participant Site
    You->>Browser: Tap "Sign in"
    Browser->>Site: Ask for a challenge
    Site-->>Browser: Random challenge
    Browser->>You: Fingerprint or face?
    You-->>Browser: Touch the sensor
    Browser->>Site: Signed challenge
    alt Signature is valid
        Site-->>Browser: Signed in
    else Signature is wrong
        Site-->>Browser: Try again
    end`,
  },
  {
    id: 'state',
    name: 'States',
    code: `stateDiagram-v2
    [*] --> OnShelf
    OnShelf --> Borrowed: check out
    Borrowed --> Overdue: due date passes
    Borrowed --> OnShelf: return
    Overdue --> OnShelf: return and pay fine
    Overdue --> Lost: 60 days
    Lost --> [*]`,
  },
  {
    id: 'er',
    name: 'Database',
    code: `erDiagram
    COOK ||--o{ RECIPE : writes
    RECIPE ||--|{ STEP : has
    RECIPE }o--|{ INGREDIENT : uses
    RECIPE {
        string title
        int serves
        int minutes
    }
    STEP {
        int position
        string instruction
    }
    INGREDIENT {
        string name
        string unit
    }`,
  },
  {
    id: 'class',
    name: 'Classes',
    code: `classDiagram
    class Shape {
        <<interface>>
        +area() number
        +bounds() Box
    }
    class Circle {
        -number radius
        +area() number
    }
    class Polygon {
        -Point[] points
        +area() number
    }
    Shape <|.. Circle
    Shape <|.. Polygon
    Polygon o-- Point`,
  },
  {
    id: 'gantt',
    name: 'Schedule',
    code: `gantt
    title Kitchen renovation
    dateFormat YYYY-MM-DD
    axisFormat %b %d
    section Plan
    Measure and draw     :done, a1, 2027-01-04, 5d
    Order cabinets       :active, a2, after a1, 14d
    section Build
    Demolition           :b1, after a1, 4d
    Plumbing and wiring  :crit, b2, after b1, 8d
    Fit cabinets         :b3, after a2, 6d
    section Finish
    Paint                :c1, after b3, 3d
    First dinner         :milestone, after c1, 0d`,
  },
  {
    id: 'timeline',
    name: 'Timeline',
    code: `timeline
    title A short history of diagrams
    1786 : Playfair draws the bar chart
    1858 : Nightingale's rose diagram
    1869 : Minard maps a lost army
    1921 : The Gilbreths chart a process
    1997 : UML becomes a standard
    2014 : Mermaid turns text into diagrams`,
  },
  {
    id: 'mindmap',
    name: 'Mind map',
    code: `mindmap
  root((A good diagram))
    One idea
      Clear title
      Nothing extra
    Order
      Reads one way
      Few crossings
    Words
      Short labels
      Verbs on arrows
    Contrast
      Two or three colors`,
  },
  {
    id: 'git',
    name: 'Git branches',
    code: `gitGraph
    commit id: "draft"
    branch redesign
    commit id: "new layout"
    commit id: "dark mode"
    checkout main
    commit id: "fix typo"
    merge redesign tag: "v2.0"
    commit id: "ship it"`,
  },
  {
    id: 'quadrant',
    name: 'Priorities',
    code: `quadrantChart
    title What to fix first
    x-axis Easy --> Hard
    y-axis Rarely noticed --> Always noticed
    quadrant-1 Plan it
    quadrant-2 Do it today
    quadrant-3 Leave it
    quadrant-4 Say no
    Clipped labels: [0.18, 0.88]
    Slow first load: [0.42, 0.74]
    New editor: [0.78, 0.82]
    Old browser bug: [0.82, 0.22]
    Footer spacing: [0.22, 0.2]`,
  },
  {
    id: 'pie',
    name: 'Pie',
    code: `pie showData
    title Where a day goes
    "Sleep" : 8
    "Work" : 7
    "Meals and chores" : 4
    "Friends and family" : 3
    "Reading" : 2`,
  },
  {
    id: 'chart',
    name: 'Bars and lines',
    code: `xychart-beta
    title "Bread baked per day"
    x-axis [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
    y-axis "Loaves" 0 --> 60
    bar [18, 22, 20, 26, 34, 52, 41]
    line [16, 20, 21, 24, 31, 47, 44]`,
  },
];
