import type { CollectionConfig } from "payload";
import {
  staffPanelAdmission,
  minimizeEditorIdentity,
  usersCreateAccess,
  usersDeleteAccess,
  usersReadAccess,
  usersUpdateAccess,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import {
  usersBeforeChangeGuard,
  usersBeforeDeleteGuard,
} from "../hooks/delete-guards";
import { ROLE_OPTIONS, isPrivilegedRole, roleOf, type UserWithRole } from "../roles";
import { forgotPassword, guardRecovery, takeRecoveryUpdate } from "../recovery";
import {revokePilotOwnerPush} from "../hooks/owner-push-revoke";

export const Users: CollectionConfig = {
  slug: "users",
  labels: {
    singular: "Пользователь",
    plural: "Пользователи",
  },
  auth: { forgotPassword },
  admin: {
    group: ADMIN_GROUP.SYSTEM,
    useAsTitle: "email",
    // The own-account view does not grant visibility of the Users management list.
    hidden: ({ user }) => !isPrivilegedRole(roleOf(user as UserWithRole)),
    description:
      "Роли: Владелец (admin), Контент-редактор (editor), Разработчик (developer). Не удаляйте последнего владельца/разработчика.",
  },
  access: {
    // Payload evaluates the auth collection's access.admin for admission to the
    // entire Admin panel. Users CRUD below stays owner/developer-only.
    admin: staffPanelAdmission,
    read: usersReadAccess,
    create: usersCreateAccess,
    update: usersUpdateAccess,
    delete: usersDeleteAccess,
  },
  hooks: {
    // Payload applies afterRead to the copied auth user after session creation.
    // Limit editor identity serialization, not the underlying session model.
    afterRead: [({ doc, req }) => minimizeEditorIdentity(doc, req.user as UserWithRole)],
    beforeOperation: [guardRecovery],
    beforeChange: [(args) => {
      if (args.operation === "update") {
        const reset = takeRecoveryUpdate(args.req, args.originalDoc, args.data);
        if (reset) return reset;
      }
      return usersBeforeChangeGuard(args);
    }],
    beforeDelete: [usersBeforeDeleteGuard],
    afterLogout: [async ({req})=>{if(req.user?.collection==="users")await revokePilotOwnerPush(req,req.user.id);}],
    afterChange: [async ({doc,previousDoc,operation,req})=>{
      if(operation==="update"&&previousDoc?.role==="admin"&&doc.role!=="admin")await revokePilotOwnerPush(req,doc.id);
      return doc;
    }],
  },
  fields: [
    {
      name: "name",
      type: "text",
      label: "Имя",
    },
    {
      name: "role",
      type: "select",
      label: "Роль",
      required: true,
      options: [...ROLE_OPTIONS],
      // Least privilege for invitations: a role is never implicitly owner.
      defaultValue: "editor",
      admin: {
        description:
          "По умолчанию - контент-редактор (без заявок и пользователей). Роль владельца выбирается явно; назначить разработчика может только разработчик.",
      },
    },
  ],
};
