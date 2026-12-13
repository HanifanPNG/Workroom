<?php

namespace App;

enum WorkspaceRole: string
{
    case Owner = 'owner';
    case Member = 'member';
}
