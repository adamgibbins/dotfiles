local terminal = "com.superlogical.terminal"

local function in_jj_repo(dir)
  while dir and dir ~= "" do
    local f = io.open(dir .. "/.jj", "r")
    if f then f:close() return true end
    dir = dir:match("^(.*)/[^/]*$")
  end
  return false
end

local function vcs_layer(block_id)
  local view = rex.session.view{}
  for _, window in ipairs(view.windows or {}) do
    for _, layer in ipairs(window.layers or {}) do
      for _, block in ipairs(layer.blocks or {}) do
        if layer.kind == "floating" and block.label == "vcs" and block.block_id == block_id then
          return layer.layer_id
        end
      end
    end
  end
end

rex.action{
  name  = "vcs_float",
  title = "Toggle jjui or lazygit",
  run   = function(ctx, args)
    local layer = vcs_layer(ctx.block_id)
    if layer then
      rex.session.close_layer{ layer_id = layer }
      return
    end

    local pwd = rex.block.call(terminal, "pwd", { block_id = ctx.block_id })
    local proc = rex.block.call(terminal, "process", { block_id = ctx.block_id })
    local cwd = (pwd and pwd.pwd) or (proc and proc.foreground and proc.foreground.cwd)
    local _, err = rex.session.new_layer{
      bounds = { 0.05, 0.05, 0.9, 0.9 },
      focus  = true,
      layout = rex.layout.block{
        flavor  = terminal .. ".shell",
        label   = "vcs",
        options = { command = { in_jj_repo(cwd) and "jjui" or "lazygit" }, cwd = cwd },
      },
    }
    if err ~= nil then error(err, 0) end
  end,
}

rex.action{
  name  = "fork_claude",
  title = "Fork Claude",
  run   = function(ctx, args)
    local proc = rex.block.call(terminal, "process", { block_id = ctx.block_id })
    local fg = proc and proc.foreground
    if not fg or fg.name ~= "claude" then error("focused pane isn't running claude", 0) end
    local f = io.open(os.getenv("HOME") .. "/.claude/sessions/" .. fg.pid .. ".json")
    if not f then error("no claude session file for pid " .. fg.pid, 0) end
    local id = rex.json.decode(f:read("*a")).sessionId
    f:close()
    local _, err = rex.session.new_window{
      window_label = "claude fork",
      layout       = rex.layout.block{
        flavor  = terminal .. ".shell",
        options = { command = { "claude", "--resume", id, "--fork-session" }, cwd = fg.cwd },
      },
    }
    if err ~= nil then error(err, 0) end
  end,
}

rex.bind("ctrl+alt+shift+f", "fork_claude")
rex.bind("ctrl+alt+shift+l", "vcs_float")
