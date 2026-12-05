import { createBrowserRouter } from 'react-router';
import { ChatPage } from '@/pages/chat';
import { CreateGroupPage } from '@/pages/create-group';
import { DrawPage } from '@/pages/draw';
import { GiftAssistantPage } from '@/pages/gift-assistant';
import { GroupMembersPage } from '@/pages/group-members';
import { GroupOverviewPage } from '@/pages/group-overview';
import { GroupSettingsPage } from '@/pages/group-settings';
import { GroupsPage } from '@/pages/groups';
import { JoinGroupPage } from '@/pages/join-group';
import { MyWishlistPage } from '@/pages/my-wishlist';
import { LandingPage } from '@/pages/landing';
import { NotFoundPage } from '@/pages/not-found';
import { ProfilePage } from '@/pages/profile';
import { RecipientPage } from '@/pages/recipient';
import { RevealPage } from '@/pages/reveal';
import { SignInPage } from '@/pages/sign-in';
import { SignUpPage } from '@/pages/sign-up';
import { paths } from '@/shared/routes';
import { AppLayout } from '../layouts/AppLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { GroupLayout } from '../layouts/GroupLayout';
import { RedirectIfSession, RequireSession } from './RequireSession';
import { RouteError } from './RouteError';

export const routes = [
  {
    errorElement: <RouteError />,
    children: [
      // Публичная страница проекта: доступна и без входа
      { index: true, element: <LandingPage /> },
      {
        element: <RedirectIfSession />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: paths.signIn, element: <SignInPage /> },
              { path: paths.signUp, element: <SignUpPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireSession />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                path: paths.groups,
                element: <GroupsPage />,
                // Новая группа открывается шторкой поверх списка
                children: [{ path: 'new', element: <CreateGroupPage /> }],
              },
              { path: '/join', element: <JoinGroupPage /> },
              { path: '/join/:code', element: <JoinGroupPage /> },
              { path: paths.profile, element: <ProfilePage /> },
              {
                path: '/groups/:groupId',
                element: <GroupLayout />,
                children: [
                  { index: true, element: <GroupOverviewPage /> },
                  { path: 'members', element: <GroupMembersPage /> },
                  { path: 'settings', element: <GroupSettingsPage /> },
                  { path: 'wishlist', element: <MyWishlistPage /> },
                  { path: 'draw', element: <DrawPage /> },
                  { path: 'recipient', element: <RecipientPage /> },
                  { path: 'chat', element: <ChatPage /> },
                  { path: 'chat/:conversationId', element: <ChatPage /> },
                  { path: 'gift-assistant', element: <GiftAssistantPage /> },
                  { path: 'reveal', element: <RevealPage /> },
                ],
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
