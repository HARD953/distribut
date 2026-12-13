"use client";
/**
 * Droits d'action du compte connecté, par module : voir (droit de menu), créer, modifier, supprimer, exporter.
 * Même règle que le serveur (api.models.Role.can) : module jamais réglé = tout permis ; le serveur refuse de toute
 * façon ce qui n'est pas permis, l'interface se contente de ne pas proposer le bouton.
 */
import React, { createContext, useContext } from "react";

export type Action = "view" | "create" | "update" | "delete" | "export";
export type RightsMap = Record<string, Partial<Record<Exclude<Action, "view">, boolean>>>;

type Can = (module: string, action?: Action) => boolean;
const RightsContext = createContext<Can>(() => true);

/** Pseudo-module des fonctions réservées à l'équipe LanfiaLink (découpage, marques globales…). */
export const TEAM = "__equipe_lanfialink__";

export function rightsFrom(role: Record<string, any> | null | undefined, isSuperuser: boolean): Can {
  return (module, action = "view") => {
    if (isSuperuser) return true;
    if (module === TEAM) return false;
    if (!role?.[module]) return false;
    if (action === "view") return true;
    const actions = (role.rights as RightsMap | undefined)?.[module];
    return !actions || Boolean(actions[action]);
  };
}

export const RightsProvider = ({ can, children }: { can: Can; children: React.ReactNode }) => (
  <RightsContext.Provider value={can}>{children}</RightsContext.Provider>
);

/** `const can = useRights("inventaire"); can("create")` */
export function useRights(module: string) {
  const can = useContext(RightsContext);
  return (action: Action = "view") => can(module, action);
}

/** Affiche `children` seulement si le compte peut faire `action` dans `module` : `<Can module="activations" action="create">…</Can>` */
export function Can({ module, action = "view", children }: { module: string; action?: Action; children: React.ReactNode }) {
  const can = useContext(RightsContext);
  return can(module, action) ? <>{children}</> : null;
}
