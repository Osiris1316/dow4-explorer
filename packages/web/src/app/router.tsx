import { createBrowserRouter } from "react-router-dom";
import { Layout } from "./Layout";
import { HomePage } from "../pages/home/HomePage";
import { FactionPage } from "../pages/faction/FactionPage";
import { EntityPage } from "../pages/entity/EntityPage";
import { NamesPage } from "../pages/names/NamesPage";
import { SearchPage } from "../pages/search/SearchPage";
import { NotFound } from "../pages/NotFound";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/factions/:faction", element: <FactionPage /> },
      { path: "/factions/:faction/:tab", element: <FactionPage /> },
      { path: "/e/:id", element: <EntityPage /> },
      { path: "/names", element: <NamesPage /> },
      { path: "/search", element: <SearchPage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
