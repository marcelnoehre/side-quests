import { useEffect, useState } from "react";
import { Editor } from "./components/Editor/Editor";
import { Follow } from "./components/Follow/Follow";
import { Library } from "./components/Library/Library";
import { storageAvailable } from "./lib/storage";
import { useProjects } from "./lib/useProjects";
import { useRoute } from "./lib/route";

export default function App() {
  const route = useRoute();
  const projects = useProjects();
  const [canStore] = useState(storageAvailable);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.name]);

  return (
    <>
      {!canStore && (
        <p className="banner no-print" role="status">
          Your browser doesn't allow saving here (private mode or blocked
          storage). Everything works, but progress and your own projects won't
          be kept after you close the tab.
        </p>
      )}
      {route.name === "library" && <Library projects={projects} />}
      {route.name === "follow" && <Follow id={route.id} projects={projects} />}
      {route.name === "new" && <Editor projects={projects} />}
      {route.name === "edit" && (
        <Editor key={route.id} id={route.id} projects={projects} />
      )}
    </>
  );
}
