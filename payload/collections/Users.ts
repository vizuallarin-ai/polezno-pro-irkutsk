import type { CollectionConfig } from "payload";
import {
  ownerOrDeveloperPanelAccess,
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
import { ROLE_OPTIONS } from "../roles";
import { forgotPassword, guardRecovery, takeRecoveryUpdate } from "../recovery";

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
    description:
      "Роли: Владелец (admin), Контент-редактор (editor), Разработчик (developer). Не удаляйте последнего владельца/разработчика.",
  },
  access: {
    admin: ownerOrDeveloperPanelAccess,
    read: usersReadAccess,
    create: usersCreateAccess,
    update: usersUpdateAccess,
    delete: usersDeleteAccess,
  },
  hooks: {
    beforeOperation: [guardRecovery],
    beforeChange: [(args) => {
      if (args.operation === "update") {
        const reset = takeRecoveryUpdate(args.req, args.originalDoc, args.data);
        if (reset) return reset;
      }
      return usersBeforeChangeGuard(args);
    }],
    beforeDelete: [usersBeforeDeleteGuard],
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
      defaultValue: "admin",
      admin: {
        description:
          "Владелец - контент и заявки. Редактор - только контент (без заявок и пользователей). Разработчик - технический полный доступ.",
      },
    },
  ],
};
