import SwiftUI

struct ConversationsContent: View {
    let data: ScreenData
    let actions: ScreenActions
    @LocalState private var unread = false
    var body: some View {
        VStack(alignment:.leading,spacing:Metrics.large) {
            HStack { Text(Words.Chats.CHATS.nChats(String(data.rows.count))).foregroundStyle(Tokens.ink3.color); Spacer(); if data.canCreate { RoomButton(title:Words.Chats.CHATS.start,icon:.plus,primary:true) { actions.open(.newConversation,nil) } } }
            HStack {
                Picker(ScreenID.conversations.title,selection:$unread) { Text(NativeWords.all).tag(false); Text(Words.Chats.CHATS.unread).tag(true) }.pickerStyle(.segmented).frame(maxWidth:Metrics.sidebar)
                Spacer()
                IconButton(icon:.check,label:Words.Chats.CHATS.markAllRead,action:actions.future)
            }
            RecordRows(rows:unread ? data.rows.filter { !$0.badge.isEmpty } : data.rows,actions:actions)
        }.padding(Metrics.gutter)
    }
}
struct MessageContent: View {
    let message: DisplayMessage
    let actions: ScreenActions
    var body: some View {
        HStack(alignment:.top,spacing:Metrics.medium) {
            Button { actions.open(.personCard,nil) } label: { Avatar(initials:message.initials,tint:message.initials == "SA" ? 2 : 3) }.buttonStyle(.plain).accessibilityLabel(message.name)
            VStack(alignment:.leading,spacing:Metrics.small) {
                HStack(alignment:.firstTextBaseline,spacing:Metrics.small) { Text(message.name).fontWeight(.semibold); Text(message.time).roomType(.small).foregroundStyle(Tokens.ink3.color) }
                Text(message.deleted ? NativeWords.deletedMessage : message.text).foregroundStyle(message.deleted ? Tokens.ink3.color : Tokens.ink.color).fixedSize(horizontal:false,vertical:true)
                if message.task && !message.deleted {
                    Panel {
                        VStack(alignment:.leading,spacing:Metrics.medium) {
                            Text(SampleData.handle).roomType(.mono).foregroundStyle(Tokens.ink3.color)
                            Button { actions.open(.taskOver,nil) } label: { Text(SampleData.taskTitle).fontWeight(.medium).multilineTextAlignment(.leading).foregroundStyle(Tokens.ink.color) }.buttonStyle(.plain)
                            HStack { Chip(text:NativeWords.backlog,icon:.statusBacklog); Glyph(.priority) }
                        }.padding(Metrics.medium)
                    }
                }
                if message.replies > 0 { Button { actions.open(.thread,message.id) } label: { Text(NativeWords.replies(message.replies)).roomType(.small).foregroundStyle(Tokens.accent.color).frame(minHeight:Metrics.touch,alignment:.leading) }.buttonStyle(.plain) }
            }.frame(maxWidth:.infinity,alignment:.leading)
        }.foregroundStyle(Tokens.ink.color).padding(.vertical,Metrics.small)
    }
}
struct ComposerContent: View {
    let placeholder: String
    let actions: ScreenActions
    @LocalState private var text = ""
    var body: some View {
        Panel {
            VStack(alignment:.leading,spacing:Metrics.small) {
                TextField(placeholder,text:$text,axis:.vertical).textFieldStyle(.plain).lineLimit(2...6).foregroundStyle(Tokens.ink.color)
                HStack(spacing:Metrics.tiny) {
                    IconButton(icon:.attachment,label:Words.Common.MAKE.attachAFile,action:actions.future)
                    IconButton(icon:.compose,label:Words.Common.WRITING.bold,action:actions.future)
                    IconButton(icon:.emoji,label:NativeWords.emoji) { actions.open(.emoji,nil) }
                    Spacer(minLength:0)
                    IconButton(icon:.more,label:Words.Common.BAR.close,action:actions.future)
                    Button(action:actions.future) { Image(systemName:Icon.send.symbol).foregroundStyle(Tokens.onAccent.color).frame(width:Metrics.touch,height:Metrics.touch).background(Tokens.accent.color).clipShape(Circle()) }.buttonStyle(.plain).accessibilityLabel(Words.Common.BAR.send)
                }
            }.padding(Metrics.small)
        }
    }
}
struct ConversationContent: View {
    let screen: ScreenID
    let data: ScreenData
    let actions: ScreenActions
    var body: some View {
        VStack(alignment:.leading,spacing:0) {
            HStack {
                ForEach(Array(SampleData.people.prefix(3))) { person in Avatar(initials:person.badge,tint:person.tint) }
                Spacer(minLength:0)
                IconButton(icon:.search,label:ScreenID.findRoom.title) { actions.open(.findRoom,nil) }
                IconButton(icon:.image,label:ScreenID.shared.title) { actions.open(.shared,nil) }
                IconButton(icon:.bell,label:ScreenID.notify.title) { actions.open(.notify,nil) }
                IconButton(icon:.settings,label:ScreenID.roomPeople.title) { actions.open(.roomPeople,nil) }
            }.padding(.horizontal,Metrics.gutter)
            Rule()
            ScrollViewReader { reader in
                ScrollView {
                    LazyVStack(alignment:.leading,spacing:Metrics.medium) {
                        Button(NativeWords.earlier,action:actions.future).roomType(.small).foregroundStyle(Tokens.ink3.color).padding(Metrics.medium)
                        HStack { Rule(); Text(NativeWords.today).roomType(.small).foregroundStyle(Tokens.ink3.color); Rule() }.padding(.vertical,Metrics.small)
                        ForEach(data.messages) { message in MessageContent(message:message,actions:actions).id(message.id) }
                    }.padding(Metrics.gutter).frame(maxWidth:Tokens.measure).frame(maxWidth:.infinity)
                }.defaultScrollAnchor(.bottom,for:.initialOffset)
            }
            ComposerContent(placeholder:screen == .thread ? Words.Common.BAR.reply : NativeWords.messagePlaceholder,actions:actions).padding(Metrics.gutter)
        }
    }
}
